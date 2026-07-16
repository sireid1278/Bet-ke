import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { getDb, saveDb, generateId, Bet, BetSelection, Transaction, AuditLog, Notification } from '@/lib/db';

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized. Please login.' }, { status: 401 });
    }

    const { type, selections, amount, walletType } = await req.json();

    if (!amount || amount <= 0) {
      return NextResponse.json({ error: 'Please enter a valid bet amount.' }, { status: 400 });
    }

    if (!selections || !Array.isArray(selections) || selections.length === 0) {
      return NextResponse.json({ error: 'Please select at least one match.' }, { status: 400 });
    }

    if (type === 'single' && selections.length > 1) {
      return NextResponse.json({ error: 'Single bets can only have one selection.' }, { status: 400 });
    }

    if (type === 'multi' && selections.length < 2) {
      return NextResponse.json({ error: 'Multi-bets must have at least two selections.' }, { status: 400 });
    }

    const betAmount = Number(amount);
    const chosenWallet = walletType === 'bonus' ? 'bonus' : 'main';

    const db = getDb();

    // Verify wallet
    const walletIndex = db.wallets.findIndex(w => w.userId === user.id);
    if (walletIndex === -1) {
      return NextResponse.json({ error: 'Wallet not found.' }, { status: 404 });
    }

    const wallet = db.wallets[walletIndex];

    if (chosenWallet === 'main' && wallet.mainBalance < betAmount) {
      return NextResponse.json({ error: 'Insufficient funds in Main Wallet.' }, { status: 400 });
    }

    if (chosenWallet === 'bonus' && wallet.bonusBalance < betAmount) {
      return NextResponse.json({ error: 'Insufficient funds in Bonus Wallet.' }, { status: 400 });
    }

    // Deduct amount
    if (chosenWallet === 'main') {
      db.wallets[walletIndex].mainBalance -= betAmount;
    } else {
      db.wallets[walletIndex].bonusBalance -= betAmount;
    }

    // Calculate accumulative odds
    let totalOdds = 1;
    const resolvedSelections: BetSelection[] = [];

    for (const sel of selections) {
      const event = db.sportsEvents.find(e => e.id === sel.eventId);
      if (!event) {
        return NextResponse.json({ error: `Event not found: ${sel.homeTeam} vs ${sel.awayTeam}` }, { status: 400 });
      }

      if (event.status === 'finished') {
        return NextResponse.json({ error: 'Matches that have already finished cannot be bet on.' }, { status: 400 });
      }

      let activeOdds = sel.odds;
      // Fetch latest odds from the live DB in case they updated
      if (sel.market === '1') activeOdds = event.homeOdds;
      else if (sel.market === 'X') activeOdds = event.drawOdds;
      else if (sel.market === '2') activeOdds = event.awayOdds;

      totalOdds *= activeOdds;
      resolvedSelections.push({
        eventId: event.id,
        sport: event.sport,
        homeTeam: event.homeTeam,
        awayTeam: event.awayTeam,
        market: sel.market,
        odds: activeOdds
      });
    }

    // Round odds to 2 decimal places
    totalOdds = Math.round(totalOdds * 100) / 100;
    const possibleWin = Math.round(betAmount * totalOdds * 100) / 100;

    const betId = 'bet-' + generateId();
    const newBet: Bet = {
      id: betId,
      userId: user.id,
      type,
      selections: resolvedSelections,
      amount: betAmount,
      odds: totalOdds,
      possibleWin,
      status: 'pending',
      createdAt: new Date().toISOString()
    };

    db.bets.push(newBet);

    // Record Transaction
    const betTx: Transaction = {
      id: 'tx-' + generateId(),
      userId: user.id,
      type: 'bet_placed',
      amount: betAmount,
      walletType: chosenWallet,
      description: `Bet placed (${type === 'single' ? 'Single' : 'Multi-Bet' + ' ' + selections.length + ' legs'}), Odds: ${totalOdds}`,
      createdAt: new Date().toISOString()
    };
    db.transactions.push(betTx);

    // Notification
    const betNotif: Notification = {
      id: 'notif-' + generateId(),
      userId: user.id,
      title: 'Bet Placed Successfully',
      message: `You placed a KES ${betAmount} ${type} bet with total odds of ${totalOdds}. Potential win: KES ${possibleWin}.`,
      isRead: false,
      createdAt: new Date().toISOString()
    };
    db.notifications.push(betNotif);

    // Audit Log
    const betLog: AuditLog = {
      id: 'log-' + generateId(),
      userId: user.id,
      action: 'BET_PLACED',
      details: `Placed ${type} bet of KES ${betAmount} via ${chosenWallet} wallet. Potential payout: KES ${possibleWin}`,
      createdAt: new Date().toISOString()
    };
    db.auditLogs.push(betLog);

    saveDb(db);

    return NextResponse.json({
      success: true,
      message: 'Bet placed successfully!',
      betId,
      wallet: db.wallets[walletIndex]
    });

  } catch (error) {
    console.error('Bet placing error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
