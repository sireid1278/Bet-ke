import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { getDb, saveDb, generateId, AuditLog, Transaction, Notification } from '@/lib/db';

export async function POST(req: NextRequest) {
  try {
    const adminUser = await getCurrentUser(req);

    if (!adminUser || adminUser.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized. Admin access only.' }, { status: 403 });
    }

    const { targetUserId, amount, description } = await req.json();

    if (!targetUserId || !amount || amount <= 0) {
      return NextResponse.json({ error: 'User ID and positive bonus amount are required.' }, { status: 400 });
    }

    const bonusAmount = Number(amount);
    const bonusDesc = description ? description.trim() : 'Manual Promotional Credit';

    const db = getDb();
    const user = db.users.find(u => u.id === targetUserId);

    if (!user) {
      return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    }

    const walletIndex = db.wallets.findIndex(w => w.userId === targetUserId);
    if (walletIndex === -1) {
      return NextResponse.json({ error: 'Wallet not found.' }, { status: 404 });
    }

    // Credit bonus balance
    db.wallets[walletIndex].bonusBalance += bonusAmount;

    // Transaction
    db.transactions.push({
      id: 'tx-' + generateId(),
      userId: targetUserId,
      type: 'bonus_credit',
      amount: bonusAmount,
      walletType: 'bonus',
      description: bonusDesc,
      createdAt: new Date().toISOString()
    });

    // Notification
    db.notifications.push({
      id: 'notif-' + generateId(),
      userId: targetUserId,
      title: 'Admin Bonus Credited!',
      message: `You have been awarded a promotional bonus of KES ${bonusAmount} (${bonusDesc}). Check your Bonus wallet!`,
      isRead: false,
      createdAt: new Date().toISOString()
    });

    // Audit Log
    db.auditLogs.push({
      id: 'log-' + generateId(),
      userId: adminUser.id,
      action: 'ADMIN_MANUAL_BONUS_CREDIT',
      details: `Admin credited KES ${bonusAmount} bonus to user ${user.email} (${user.id}). Reason: ${bonusDesc}`,
      createdAt: new Date().toISOString()
    });

    saveDb(db);

    return NextResponse.json({
      success: true,
      message: `Successfully credited KES ${bonusAmount} bonus to user ${user.name}.`,
      wallet: db.wallets[walletIndex]
    });

  } catch (error) {
    console.error('Admin manual bonus credit error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
