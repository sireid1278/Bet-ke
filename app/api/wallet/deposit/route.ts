import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { getDb, saveDb, generateId, Deposit, Transaction, AuditLog, Notification } from '@/lib/db';

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized. Please login.' }, { status: 401 });
    }

    const { action, amount, phone, depositId, promoCode } = await req.json();

    const db = getDb();

    // 1. Initiate Deposit (Create Pending STK Push)
    if (action === 'initiate') {
      if (!amount || amount <= 0) {
        return NextResponse.json({ error: 'Please enter a valid deposit amount.' }, { status: 400 });
      }
      if (!phone) {
        return NextResponse.json({ error: 'Please enter a valid M-Pesa phone number.' }, { status: 400 });
      }

      // Format phone number
      let formattedPhone = phone.trim();
      if (formattedPhone.startsWith('0')) {
        formattedPhone = '+254' + formattedPhone.substring(1);
      }

      const newDepositId = 'dep-' + generateId();
      const newDeposit: Deposit = {
        id: newDepositId,
        userId: user.id,
        phone: formattedPhone,
        amount: Number(amount),
        tillNumber: '6614393', // Requested Till Number
        status: 'pending',
        createdAt: new Date().toISOString()
      };

      db.deposits.push(newDeposit);

      // Audit Log
      const depositLog: AuditLog = {
        id: 'log-' + generateId(),
        userId: user.id,
        action: 'DEPOSIT_INITIATED',
        details: `User initiated M-Pesa deposit of KES ${amount} to Till 6614393`,
        createdAt: new Date().toISOString()
      };
      db.auditLogs.push(depositLog);

      saveDb(db);

      return NextResponse.json({
        success: true,
        depositId: newDepositId,
        message: 'STK Push sent successfully. Please approve the payment prompt on your phone.',
        tillNumber: '6614393'
      });
    }

    // 2. Confirm / Complete Deposit (Simulate M-Pesa Callback)
    if (action === 'confirm') {
      if (!depositId) {
        return NextResponse.json({ error: 'Deposit ID is required.' }, { status: 400 });
      }

      const depIndex = db.deposits.findIndex(d => d.id === depositId && d.userId === user.id);
      if (depIndex === -1) {
        return NextResponse.json({ error: 'Deposit record not found.' }, { status: 404 });
      }

      const deposit = db.deposits[depIndex];
      if (deposit.status !== 'pending') {
        return NextResponse.json({ error: 'Deposit has already been processed.' }, { status: 400 });
      }

      // Mark deposit as completed
      db.deposits[depIndex].status = 'completed';

      // Update wallet
      const walletIndex = db.wallets.findIndex(w => w.userId === user.id);
      if (walletIndex === -1) {
        return NextResponse.json({ error: 'Wallet not found.' }, { status: 404 });
      }

      const mainAmount = deposit.amount;
      db.wallets[walletIndex].mainBalance += mainAmount;
      db.wallets[walletIndex].totalDeposits += mainAmount;

      // Log Main Deposit Transaction
      const mainTx: Transaction = {
        id: 'tx-' + generateId(),
        userId: user.id,
        type: 'deposit',
        amount: mainAmount,
        walletType: 'main',
        description: `M-Pesa Deposit (Till 6614393)`,
        createdAt: new Date().toISOString()
      };
      db.transactions.push(mainTx);

      // Promotion calculations (Deposit Bonus + Promo Codes)
      let bonusAmount = 0;
      let bonusReason = '';

      // Check if they deposited KES 500+ for standard 20% Deposit Bonus
      if (mainAmount >= 500) {
        bonusAmount = mainAmount * 0.20;
        bonusReason = '20% Deposit Bonus for KES 500+';
      }

      // Support Promo Codes: e.g., "DOUBLE100", "BINGA50"
      if (promoCode) {
        const code = promoCode.trim().toUpperCase();
        if (code === 'DOUBLE100' && mainAmount >= 100) {
          bonusAmount = mainAmount; // 100% matching bonus
          bonusReason = `100% MATCH Promo (Code: DOUBLE100)`;
        } else if (code === 'BINGA50') {
          bonusAmount += 50; // Flat 50 bonus
          bonusReason = bonusReason ? `${bonusReason} + Flat 50 Promo (Code: BINGA50)` : 'Flat 50 Promo (Code: BINGA50)';
        }
      }

      // Apply bonus if applicable
      if (bonusAmount > 0) {
        db.wallets[walletIndex].bonusBalance += bonusAmount;

        const bonusTx: Transaction = {
          id: 'tx-' + generateId(),
          userId: user.id,
          type: 'bonus_credit',
          amount: bonusAmount,
          walletType: 'bonus',
          description: bonusReason,
          createdAt: new Date().toISOString()
        };
        db.transactions.push(bonusTx);

        // Add bonus notification
        const bonusNotif: Notification = {
          id: 'notif-' + generateId(),
          userId: user.id,
          title: 'Bonus Balance Credited!',
          message: `Awesome! You have received a bonus of KES ${bonusAmount} (${bonusReason}) from your deposit.`,
          isRead: false,
          createdAt: new Date().toISOString()
        };
        db.notifications.push(bonusNotif);
      }

      // Add standard confirmation notification
      const successNotif: Notification = {
        id: 'notif-' + generateId(),
        userId: user.id,
        title: 'M-Pesa Deposit Confirmed',
        message: `Your deposit of KES ${mainAmount} has been processed successfully. Your account has been credited.`,
        isRead: false,
        createdAt: new Date().toISOString()
      };
      db.notifications.push(successNotif);

      // Log Confirmation Audit Log
      const confirmLog: AuditLog = {
        id: 'log-' + generateId(),
        userId: user.id,
        action: 'DEPOSIT_CONFIRMED',
        details: `Deposit of KES ${mainAmount} confirmed. Total deposits: KES ${db.wallets[walletIndex].totalDeposits}`,
        createdAt: new Date().toISOString()
      };
      db.auditLogs.push(confirmLog);

      saveDb(db);

      return NextResponse.json({
        success: true,
        message: 'Deposit confirmed and wallet credited successfully!',
        creditedAmount: mainAmount,
        bonusCredited: bonusAmount,
        wallet: db.wallets[walletIndex]
      });
    }

    return NextResponse.json({ error: 'Invalid action.' }, { status: 400 });

  } catch (error) {
    console.error('Deposit error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
