import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { getDb, saveDb, generateId, SportsEvent, AuditLog, Notification, Transaction } from '@/lib/db';

export async function POST(req: NextRequest) {
  try {
    const adminUser = await getCurrentUser(req);

    if (!adminUser || adminUser.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized. Admin access only.' }, { status: 403 });
    }

    const { action, eventId, sport, homeTeam, awayTeam, homeOdds, drawOdds, awayOdds, startTime, score } = await req.json();

    const db = getDb();

    // 1. Create a new sports event
    if (action === 'create') {
      if (!sport || !homeTeam || !awayTeam || !homeOdds || !drawOdds || !awayOdds) {
        return NextResponse.json({ error: 'Missing required sports event fields.' }, { status: 400 });
      }

      const newEvent: SportsEvent = {
        id: 'ev-' + generateId(),
        sport,
        homeTeam,
        awayTeam,
        homeOdds: Number(homeOdds),
        drawOdds: Number(drawOdds),
        awayOdds: Number(awayOdds),
        status: 'pre-match',
        startTime: startTime ? new Date(startTime).toISOString() : new Date(Date.now() + 3600000 * 24).toISOString()
      };

      db.sportsEvents.push(newEvent);

      // Audit Log
      db.auditLogs.push({
        id: 'log-' + generateId(),
        userId: adminUser.id,
        action: 'ADMIN_SPORTS_CREATE',
        details: `Created new ${sport} match: ${homeTeam} vs ${awayTeam}`,
        createdAt: new Date().toISOString()
      });

      saveDb(db);

      return NextResponse.json({
        success: true,
        message: 'Sports event created successfully.',
        event: newEvent
      });
    }

    // 2. Resolve/Finish Match (Evaluate scores, resolve single and multi bets)
    if (action === 'resolve') {
      if (!eventId) {
        return NextResponse.json({ error: 'Event ID is required.' }, { status: 400 });
      }
      if (!score || !score.includes('-')) {
        return NextResponse.json({ error: 'Please specify a valid score (e.g. 2-1).' }, { status: 400 });
      }

      const eventIndex = db.sportsEvents.findIndex(e => e.id === eventId);
      if (eventIndex === -1) {
        return NextResponse.json({ error: 'Sports event not found.' }, { status: 404 });
      }

      const event = db.sportsEvents[eventIndex];
      if (event.status === 'finished') {
        return NextResponse.json({ error: 'This event has already been finished and resolved.' }, { status: 400 });
      }

      // Update match status
      db.sportsEvents[eventIndex].status = 'finished';
      db.sportsEvents[eventIndex].score = score.trim();
      db.sportsEvents[eventIndex].minute = 90;

      // Determine winning market: "1" (Home), "X" (Draw), "2" (Away)
      const parts = score.split('-');
      const homeScore = parseInt(parts[0]);
      const awayScore = parseInt(parts[1]);

      let winningOutcome: '1' | 'X' | '2' = 'X';
      if (homeScore > awayScore) {
        winningOutcome = '1';
      } else if (homeScore < awayScore) {
        winningOutcome = '2';
      }

      // Log Resolution
      db.auditLogs.push({
        id: 'log-' + generateId(),
        userId: adminUser.id,
        action: 'ADMIN_SPORTS_RESOLVED',
        details: `Resolved match ${event.homeTeam} vs ${event.awayTeam} with score ${score}. Winning outcome: ${winningOutcome}`,
        createdAt: new Date().toISOString()
      });

      // Track how many bets resolved
      let resolvedWon = 0;
      let resolvedLost = 0;

      // Look at ALL pending bets
      db.bets = db.bets.map(bet => {
        if (bet.status !== 'pending') {
          return bet; // already resolved
        }

        // Check if this bet includes the resolved event
        const hasMatch = bet.selections.some(sel => sel.eventId === eventId);
        if (!hasMatch) {
          return bet;
        }

        // Evaluate all selections on this bet
        let isBetLost = false;
        let areAllFinished = true;

        for (const sel of bet.selections) {
          // If the selection is the one we are resolving now
          if (sel.eventId === eventId) {
            if (sel.market !== winningOutcome) {
              isBetLost = true;
            }
          } else {
            // Check other legs
            const otherEvent = db.sportsEvents.find(e => e.id === sel.eventId);
            if (!otherEvent) {
              isBetLost = true; // Error backup
            } else if (otherEvent.status === 'finished') {
              // Determine winning outcome for other leg
              const otherParts = otherEvent.score?.split('-');
              if (otherParts) {
                const ohScore = parseInt(otherParts[0]);
                const oaScore = parseInt(otherParts[1]);
                let otherWinningOutcome: '1' | 'X' | '2' = 'X';
                if (ohScore > oaScore) otherWinningOutcome = '1';
                else if (ohScore < oaScore) otherWinningOutcome = '2';

                if (sel.market !== otherWinningOutcome) {
                  isBetLost = true;
                }
              } else {
                areAllFinished = false;
              }
            } else {
              areAllFinished = false; // still pending
            }
          }
        }

        if (isBetLost) {
          resolvedLost++;
          // Notify user
          db.notifications.push({
            id: 'notif-' + generateId(),
            userId: bet.userId,
            title: 'Bet Outcome: Lost',
            message: `Your bet of KES ${bet.amount} has been settled as Lost (${event.homeTeam} vs ${event.awayTeam} finished ${score}).`,
            isRead: false,
            createdAt: new Date().toISOString()
          });

          return { ...bet, status: 'lost' };
        }

        if (areAllFinished) {
          // All legs matched their winning outcomes! Bet Won!
          resolvedWon++;
          const winAmount = bet.possibleWin;

          // Find wallet the bet was placed under
          // Since we track bets using transaction history, let's verify if bet used main or bonus wallet
          // Default to main wallet if we cannot find the transaction, else use transaction's wallet
          const originalTx = db.transactions.find(tx => tx.userId === bet.userId && tx.type === 'bet_placed' && tx.description.includes(bet.id));
          const walletType: 'main' | 'bonus' = originalTx?.walletType === 'bonus' ? 'bonus' : 'main';

          const walletIndex = db.wallets.findIndex(w => w.userId === bet.userId);
          if (walletIndex !== -1) {
            if (walletType === 'main') {
              db.wallets[walletIndex].mainBalance += winAmount;
            } else {
              db.wallets[walletIndex].bonusBalance += winAmount;
            }
            db.wallets[walletIndex].totalWinnings += winAmount;
          }

          // Credit Transaction
          db.transactions.push({
            id: 'tx-' + generateId(),
            userId: bet.userId,
            type: 'bet_won',
            amount: winAmount,
            walletType,
            description: `Bet Won! Payout for bet id ${bet.id}`,
            createdAt: new Date().toISOString()
          });

          // Notification
          db.notifications.push({
            id: 'notif-' + generateId(),
            userId: bet.userId,
            title: '🎉 Congratulations! Bet Won!',
            message: `Your bet has been settled as Won! We have credited KES ${winAmount} to your ${walletType} wallet.`,
            isRead: false,
            createdAt: new Date().toISOString()
          });

          return { ...bet, status: 'won' };
        }

        return bet; // Still has pending legs, remains pending
      });

      saveDb(db);

      return NextResponse.json({
        success: true,
        message: `Match resolved as ${score}. Bets settled: ${resolvedWon} Won, ${resolvedLost} Lost.`,
        event: db.sportsEvents[eventIndex]
      });
    }

    return NextResponse.json({ error: 'Invalid action.' }, { status: 400 });

  } catch (error) {
    console.error('Admin sports edit error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
