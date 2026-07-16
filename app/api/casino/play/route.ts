import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { getDb, saveDb, generateId, Transaction, AuditLog, Notification } from '@/lib/db';

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized. Please login.' }, { status: 401 });
    }

    const { game, action, amount, walletType, params } = await req.json();

    if (!amount || amount <= 0) {
      return NextResponse.json({ error: 'Please enter a valid bet amount.' }, { status: 400 });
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

    // Deduct stake
    if (chosenWallet === 'main') {
      db.wallets[walletIndex].mainBalance -= betAmount;
    } else {
      db.wallets[walletIndex].bonusBalance -= betAmount;
    }

    let isWin = false;
    let payoutMultiplier = 0;
    let resultMessage = '';
    let gameDetails: any = {};

    // -------------------------------------------------------------
    // SLOTS ENGINE
    // -------------------------------------------------------------
    if (game === 'slots') {
      const symbols = ['🍒', '🍋', '🍊', '🍇', '🔔', '💎', '7️⃣'];
      const reel1 = symbols[Math.floor(Math.random() * symbols.length)];
      const reel2 = symbols[Math.floor(Math.random() * symbols.length)];
      const reel3 = symbols[Math.floor(Math.random() * symbols.length)];

      const resultReels = [reel1, reel2, reel3];
      gameDetails = { reels: resultReels };

      if (reel1 === reel2 && reel2 === reel3) {
        isWin = true;
        // Triple match payouts
        if (reel1 === '7️⃣') payoutMultiplier = 25;
        else if (reel1 === '💎') payoutMultiplier = 15;
        else if (reel1 === '🔔') payoutMultiplier = 8;
        else payoutMultiplier = 5;
        resultMessage = `JACKPOT! Three ${reel1} matched! Multiplier: ${payoutMultiplier}x`;
      } else if (reel1 === reel2 || reel1 === reel3 || reel2 === reel3) {
        isWin = true;
        payoutMultiplier = 1.5;
        const matchingSymbol = (reel1 === reel2 || reel1 === reel3) ? reel1 : reel2;
        resultMessage = `Nice! Two ${matchingSymbol} matched! Multiplier: 1.5x`;
      } else {
        isWin = false;
        resultMessage = 'No matches. Try spinning again!';
      }
    }

    // -------------------------------------------------------------
    // ROULETTE ENGINE
    // -------------------------------------------------------------
    else if (game === 'roulette') {
      const selection = params?.selection || 'red'; // red, black, number, even, odd
      const chosenNumber = params?.number; // 0 - 36
      
      const winningNumber = Math.floor(Math.random() * 37);
      
      const redNumbers = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];
      const blackNumbers = [2, 4, 6, 8, 10, 11, 13, 15, 17, 20, 22, 24, 26, 28, 29, 31, 33, 35];
      
      const winningColor = winningNumber === 0 ? 'green' : redNumbers.includes(winningNumber) ? 'red' : 'black';
      const isEven = winningNumber !== 0 && winningNumber % 2 === 0;
      const isOdd = winningNumber !== 0 && winningNumber % 2 !== 0;

      gameDetails = {
        winningNumber,
        winningColor,
        isEven,
        isOdd
      };

      if (selection === 'number') {
        if (Number(chosenNumber) === winningNumber) {
          isWin = true;
          payoutMultiplier = 35;
          resultMessage = `BINGO! Lucky number ${winningNumber} hit! Multiplier: 35x`;
        } else {
          resultMessage = `Spin landed on ${winningColor.toUpperCase()} ${winningNumber}. Your prediction was Number ${chosenNumber}.`;
        }
      } else if (selection === 'red' || selection === 'black') {
        if (selection === winningColor) {
          isWin = true;
          payoutMultiplier = 2;
          resultMessage = `Win! Spin landed on Red/Black: ${winningColor.toUpperCase()} ${winningNumber}. Payout: 2x`;
        } else {
          resultMessage = `Lost. Spin landed on ${winningColor.toUpperCase()} ${winningNumber}.`;
        }
      } else if (selection === 'even') {
        if (isEven) {
          isWin = true;
          payoutMultiplier = 2;
          resultMessage = `Win! Spin landed on EVEN number ${winningNumber}. Payout: 2x`;
        } else {
          resultMessage = `Lost. Spin landed on ODD/ZERO number ${winningNumber}.`;
        }
      } else if (selection === 'odd') {
        if (isOdd) {
          isWin = true;
          payoutMultiplier = 2;
          resultMessage = `Win! Spin landed on ODD number ${winningNumber}. Payout: 2x`;
        } else {
          resultMessage = `Lost. Spin landed on EVEN/ZERO number ${winningNumber}.`;
        }
      }
    }

    // -------------------------------------------------------------
    // BLACKJACK ENGINE (Instant round evaluation for clean flow)
    // -------------------------------------------------------------
    else if (game === 'blackjack') {
      const getCardValue = (card: string) => {
        if (['J', 'Q', 'K'].includes(card)) return 10;
        if (card === 'A') return 11;
        return parseInt(card);
      };

      const drawHand = () => {
        const suits = ['♠', '♥', '♦', '♣'];
        const values = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
        
        const card1 = values[Math.floor(Math.random() * values.length)];
        const card2 = values[Math.floor(Math.random() * values.length)];
        return [card1, card2];
      };

      const calculateScore = (hand: string[]) => {
        let score = hand.reduce((acc, card) => acc + getCardValue(card), 0);
        let aces = hand.filter(c => c === 'A').length;
        while (score > 21 && aces > 0) {
          score -= 10;
          aces -= 1;
        }
        return score;
      };

      const playerHand = drawHand();
      const dealerHand = drawHand();

      let playerScore = calculateScore(playerHand);
      let dealerScore = calculateScore(dealerHand);

      // Simulate a hit for Dealer if under 17
      if (dealerScore < 17) {
        const values = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
        dealerHand.push(values[Math.floor(Math.random() * values.length)]);
        dealerScore = calculateScore(dealerHand);
      }

      gameDetails = {
        playerHand,
        dealerHand,
        playerScore,
        dealerScore
      };

      if (playerScore > 21) {
        isWin = false;
        resultMessage = `Bust! Your hand total is ${playerScore} (over 21). Dealer wins.`;
      } else if (dealerScore > 21) {
        isWin = true;
        payoutMultiplier = 2;
        resultMessage = `Dealer busted with ${dealerScore}! You win KES ${betAmount * 2}!`;
      } else if (playerScore > dealerScore) {
        isWin = true;
        // Blackjack 3:2 payout if exactly 21 with 2 cards
        if (playerScore === 21 && playerHand.length === 2) {
          payoutMultiplier = 2.5;
          resultMessage = `BLACKJACK! Beautiful hand total of 21. Multiplier: 2.5x`;
        } else {
          payoutMultiplier = 2;
          resultMessage = `You beat the dealer! ${playerScore} vs ${dealerScore}. Multiplier: 2x`;
        }
      } else if (playerScore === dealerScore) {
        isWin = true;
        payoutMultiplier = 1; // Return stake (push)
        resultMessage = `Push! Hand tied at ${playerScore}. Stake refunded.`;
      } else {
        isWin = false;
        resultMessage = `Dealer beats your hand: ${dealerScore} vs ${playerScore}.`;
      }
    }

    // -------------------------------------------------------------
    // BACCARAT ENGINE
    // -------------------------------------------------------------
    else if (game === 'baccarat') {
      const baccaratBet = params?.selection || 'player'; // player, banker, tie
      
      const pScore = Math.floor(Math.random() * 10);
      const bScore = Math.floor(Math.random() * 10);
      
      let winner: 'player' | 'banker' | 'tie' = 'tie';
      if (pScore > bScore) winner = 'player';
      else if (bScore > pScore) winner = 'banker';

      gameDetails = {
        playerScore: pScore,
        bankerScore: bScore,
        winner
      };

      if (baccaratBet === winner) {
        isWin = true;
        if (winner === 'player') payoutMultiplier = 2;
        else if (winner === 'banker') payoutMultiplier = 1.95; // 5% house commission
        else if (winner === 'tie') payoutMultiplier = 9; // 8:1 payout or 9 for standard tie
        resultMessage = `Win! Baccarat outcome is ${winner.toUpperCase()} (${pScore} vs ${bScore}).`;
      } else {
        isWin = false;
        resultMessage = `Lost. Baccarat outcome is ${winner.toUpperCase()} (${pScore} vs ${bScore}). Your bet was on ${baccaratBet.toUpperCase()}.`;
      }
    }

    // -------------------------------------------------------------
    // CRASH (AVIATOR) INSTANT ENGINE / CASHOUT EVALUATOR
    // -------------------------------------------------------------
    else if (game === 'crash') {
      const actionType = action || 'play'; // play, cashout
      const requestedMultiplier = Number(params?.multiplier || 1.5);
      
      // Compute actual crash multiplier (random weighted curve)
      // Most times crashes low, occasionally flies high
      const seed = Math.random();
      let actualCrash = 1.0;
      if (seed < 0.1) {
        actualCrash = 1.0; // Crashes immediately at 1.00x
      } else if (seed < 0.5) {
        actualCrash = 1.0 + Math.round(Math.random() * 80) / 100; // 1.01x - 1.80x
      } else if (seed < 0.85) {
        actualCrash = 1.8 + Math.round(Math.random() * 250) / 100; // 1.81x - 4.30x
      } else {
        actualCrash = 4.3 + Math.round(Math.pow(Math.random(), 3) * 50 * 100) / 100; // up to 50x+
      }

      gameDetails = {
        actualCrash,
        requestedMultiplier
      };

      if (requestedMultiplier <= actualCrash) {
        isWin = true;
        payoutMultiplier = requestedMultiplier;
        resultMessage = `SUCCESS! Aviator cashout secured at ${requestedMultiplier}x! Plane crashed at ${actualCrash}x.`;
      } else {
        isWin = false;
        resultMessage = `CRASH! The plane flew away at ${actualCrash}x before you cashed out at ${requestedMultiplier}x.`;
      }
    }

    else {
      return NextResponse.json({ error: 'Unsupported casino game.' }, { status: 400 });
    }

    // -------------------------------------------------------------
    // PROCESS WIN / LOSS WALLET ADJUSTMENTS
    // -------------------------------------------------------------
    let winAmount = 0;
    if (isWin) {
      winAmount = Math.round(betAmount * payoutMultiplier * 100) / 100;
      
      // Credit wallet
      if (chosenWallet === 'main') {
        db.wallets[walletIndex].mainBalance += winAmount;
      } else {
        db.wallets[walletIndex].bonusBalance += winAmount;
      }
      db.wallets[walletIndex].totalWinnings += winAmount;

      // Create transaction for win payout
      const winTx: Transaction = {
        id: 'tx-' + generateId(),
        userId: user.id,
        type: 'bet_won',
        amount: winAmount,
        walletType: chosenWallet,
        description: `Casino Win: ${game.toUpperCase()} payout`,
        createdAt: new Date().toISOString()
      };
      db.transactions.push(winTx);

      // Create Win Notification if it's a significant win (e.g. payout >= 2x)
      if (payoutMultiplier >= 2) {
        const winNotif: Notification = {
          id: 'notif-' + generateId(),
          userId: user.id,
          title: `Big Win on ${game.toUpperCase()}!`,
          message: `Congratulations! You won KES ${winAmount} on ${game.toUpperCase() || 'Casino'} with a multiplier of ${payoutMultiplier}x!`,
          isRead: false,
          createdAt: new Date().toISOString()
        };
        db.notifications.push(winNotif);
      }
    }

    // Audit Log for game round
    const gameLog: AuditLog = {
      id: 'log-' + generateId(),
      userId: user.id,
      action: 'CASINO_GAME_PLAYED',
      details: `${game.toUpperCase()} played: Stake KES ${betAmount} (${chosenWallet}), Result: ${isWin ? 'WON KES ' + winAmount : 'LOST'}. Details: ${resultMessage}`,
      createdAt: new Date().toISOString()
    };
    db.auditLogs.push(gameLog);

    saveDb(db);

    return NextResponse.json({
      success: true,
      game,
      isWin,
      betAmount,
      winAmount,
      payoutMultiplier,
      resultMessage,
      gameDetails,
      wallet: db.wallets[walletIndex]
    });

  } catch (error) {
    console.error('Casino play error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
