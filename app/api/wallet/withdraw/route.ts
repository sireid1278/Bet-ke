import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { getDb, saveDb, generateId, Withdrawal, Transaction, AuditLog, Notification } from '@/lib/db';

const MIN_WITHDRAWAL_LIMIT = 50; // KES 50 minimum
const MAX_WITHDRAWAL_LIMIT = 100000; // KES 100,000 maximum

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized. Please login.' }, { status: 401 });
    }

    const { amount, phone } = await req.json();

    if (!amount || amount <= 0) {
      return NextResponse.json({ error: 'Please enter a valid withdrawal amount.' }, { status: 400 });
    }
    if (!phone) {
      return NextResponse.json({ error: 'Please enter a valid M-Pesa phone number.' }, { status: 400 });
    }

    const withdrawAmount = Number(amount);

    // Enforce limits
    if (withdrawAmount < MIN_WITHDRAWAL_LIMIT) {
      return NextResponse.json({ error: `Minimum withdrawal amount is KES ${MIN_WITHDRAWAL_LIMIT}.` }, { status: 400 });
    }
    if (withdrawAmount > MAX_WITHDRAWAL_LIMIT) {
      return NextResponse.json({ error: `Maximum withdrawal amount is KES ${MAX_WITHDRAWAL_LIMIT}.` }, { status: 400 });
    }

    const db = getDb();

    // Find and validate user wallet
    const walletIndex = db.wallets.findIndex(w => w.userId === user.id);
    if (walletIndex === -1) {
      return NextResponse.json({ error: 'Wallet not found.' }, { status: 404 });
    }

    const wallet = db.wallets[walletIndex];

    if (wallet.mainBalance < withdrawAmount) {
      return NextResponse.json({ error: 'Insufficient funds in main wallet.' }, { status: 400 });
    }

    // Format phone number
    let formattedPhone = phone.trim();
    if (formattedPhone.startsWith('0')) {
      formattedPhone = '+254' + formattedPhone.substring(1);
    }

    // Deduct from wallet balance
    db.wallets[walletIndex].mainBalance -= withdrawAmount;
    db.wallets[walletIndex].totalWithdrawals += withdrawAmount;

    const withdrawalId = 'wdr-' + generateId();
    
    // Create completed withdrawal record directly for a seamless simulation
    const newWithdrawal: Withdrawal = {
      id: withdrawalId,
      userId: user.id,
      phone: formattedPhone,
      amount: withdrawAmount,
      status: 'completed', // Completed directly to simulate direct M-Pesa API disbursement payout
      createdAt: new Date().toISOString()
    };
    db.withdrawals.push(newWithdrawal);

    // Log Withdrawal Transaction
    const withdrawTx: Transaction = {
      id: 'tx-' + generateId(),
      userId: user.id,
      type: 'withdrawal',
      amount: withdrawAmount,
      walletType: 'main',
      description: `M-Pesa Payout Withdrawal`,
      createdAt: new Date().toISOString()
    };
    db.transactions.push(withdrawTx);

    // Add withdrawal notification
    const successNotif: Notification = {
      id: 'notif-' + generateId(),
      userId: user.id,
      title: 'M-Pesa Withdrawal Processed',
      message: `Your withdrawal of KES ${withdrawAmount} to ${formattedPhone} has been successfully sent.`,
      isRead: false,
      createdAt: new Date().toISOString()
    };
    db.notifications.push(successNotif);

    // Audit Log
    const withdrawLog: AuditLog = {
      id: 'log-' + generateId(),
      userId: user.id,
      action: 'WITHDRAWAL_COMPLETED',
      details: `User withdrew KES ${withdrawAmount} to M-Pesa (${formattedPhone}). Withdrawal ID: ${withdrawalId}`,
      createdAt: new Date().toISOString()
    };
    db.auditLogs.push(withdrawLog);

    saveDb(db);

    return NextResponse.json({
      success: true,
      message: `Withdrawal of KES ${withdrawAmount} has been processed and credited to ${formattedPhone} instantly via M-Pesa.`,
      withdrawalId,
      wallet: db.wallets[walletIndex]
    });

  } catch (error) {
    console.error('Withdrawal error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
