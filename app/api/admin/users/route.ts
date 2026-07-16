import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { getDb, saveDb, generateId, AuditLog, Notification } from '@/lib/db';

export async function POST(req: NextRequest) {
  try {
    const adminUser = await getCurrentUser(req);

    if (!adminUser || adminUser.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized. Admin access only.' }, { status: 403 });
    }

    const { action, targetUserId } = await req.json();

    if (!targetUserId) {
      return NextResponse.json({ error: 'Target User ID is required.' }, { status: 400 });
    }

    const db = getDb();
    const userIndex = db.users.findIndex(u => u.id === targetUserId);

    if (userIndex === -1) {
      return NextResponse.json({ error: 'Target user not found.' }, { status: 404 });
    }

    const targetUser = db.users[userIndex];

    if (targetUser.role === 'admin') {
      return NextResponse.json({ error: 'Administrative users cannot be suspended or modified.' }, { status: 400 });
    }

    let auditDetail = '';

    if (action === 'suspend') {
      db.users[userIndex].status = 'suspended';
      auditDetail = `Admin suspended user account: ${targetUser.email} (${targetUser.id})`;
    } else if (action === 'activate') {
      db.users[userIndex].status = 'active';
      auditDetail = `Admin activated user account: ${targetUser.email} (${targetUser.id})`;
    } else if (action === 'verify') {
      db.users[userIndex].isVerified = true;
      auditDetail = `Admin manually verified phone number for user: ${targetUser.email} (${targetUser.id})`;

      // Give welcome bonus if not already given (check transactions)
      const hasWelcomeBonus = db.transactions.some(tx => tx.userId === targetUserId && tx.description === 'Welcome Bonus');
      if (!hasWelcomeBonus) {
        const walletIndex = db.wallets.findIndex(w => w.userId === targetUserId);
        if (walletIndex !== -1) {
          db.wallets[walletIndex].bonusBalance += 150;
        }
        db.transactions.push({
          id: 'tx-' + generateId(),
          userId: targetUserId,
          type: 'bonus_credit',
          amount: 150,
          walletType: 'bonus',
          description: 'Welcome Bonus',
          createdAt: new Date().toISOString()
        });
        db.notifications.push({
          id: 'notif-' + generateId(),
          userId: targetUserId,
          title: 'Welcome Bonus Credited!',
          message: 'Your account has been verified. KES 150 has been credited to your Bonus wallet.',
          isRead: false,
          createdAt: new Date().toISOString()
        });
      }
    } else {
      return NextResponse.json({ error: 'Invalid action.' }, { status: 400 });
    }

    // Add Audit Log
    const newLog: AuditLog = {
      id: 'log-' + generateId(),
      userId: adminUser.id,
      action: `ADMIN_USER_${action.toUpperCase()}`,
      details: auditDetail,
      createdAt: new Date().toISOString()
    };
    db.auditLogs.push(newLog);

    saveDb(db);

    return NextResponse.json({
      success: true,
      message: `User status updated successfully. Action: ${action}`,
      user: db.users[userIndex]
    });

  } catch (error) {
    console.error('Admin user edit error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
