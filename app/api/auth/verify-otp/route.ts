import { NextRequest, NextResponse } from 'next/server';
import { getDb, saveDb, generateId, Transaction, AuditLog, Notification, Referral } from '@/lib/db';
import { signToken } from '@/lib/auth';

export async function POST(req: NextRequest) {
  try {
    const { userId, otpCode } = await req.json();

    if (!userId || !otpCode) {
      return NextResponse.json({ error: 'User ID and OTP code are required.' }, { status: 400 });
    }

    const db = getDb();
    const userIndex = db.users.findIndex(u => u.id === userId);

    if (userIndex === -1) {
      return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    }

    const user = db.users[userIndex];

    if (user.isVerified) {
      return NextResponse.json({ error: 'User is already verified.' }, { status: 400 });
    }

    // Verify OTP code
    if (user.otpCode !== otpCode) {
      return NextResponse.json({ error: 'Invalid verification code.' }, { status: 400 });
    }

    // Check expiry
    if (user.otpExpires && new Date(user.otpExpires) < new Date()) {
      return NextResponse.json({ error: 'Verification code has expired. Please request a new one.' }, { status: 400 });
    }

    // Mark as verified
    db.users[userIndex].isVerified = true;
    db.users[userIndex].otpCode = undefined;
    db.users[userIndex].otpExpires = undefined;

    // Credit KES 150 Welcome Bonus
    const walletIndex = db.wallets.findIndex(w => w.userId === userId);
    if (walletIndex !== -1) {
      db.wallets[walletIndex].bonusBalance += 150;
    }

    // Record welcome bonus transaction
    const bonusTx: Transaction = {
      id: 'tx-' + generateId(),
      userId,
      type: 'bonus_credit',
      amount: 150,
      walletType: 'bonus',
      description: 'Welcome Bonus',
      createdAt: new Date().toISOString()
    };
    db.transactions.push(bonusTx);

    // Create a Welcome notification
    const welcomeNotif: Notification = {
      id: 'notif-' + generateId(),
      userId,
      title: 'Welcome Bonus Credited!',
      message: 'Congratulations! Your account has been verified. We have credited KES 150 to your Bonus wallet.',
      isRead: false,
      createdAt: new Date().toISOString()
    };
    db.notifications.push(welcomeNotif);

    // Log OTP verification
    const verifyLog: AuditLog = {
      id: 'log-' + generateId(),
      userId,
      action: 'USER_VERIFIED_OTP',
      details: 'User verified phone number successfully. Welcome bonus of KES 150 credited.',
      createdAt: new Date().toISOString()
    };
    db.auditLogs.push(verifyLog);

    // Process Referral Bonus if referredBy exists
    if (user.referredBy) {
      const referrerId = user.referredBy;
      const referrerIndex = db.users.findIndex(u => u.id === referrerId);
      
      if (referrerIndex !== -1) {
        // Credit Referrer KES 50 bonus
        const referrerWalletIndex = db.wallets.findIndex(w => w.userId === referrerId);
        if (referrerWalletIndex !== -1) {
          db.wallets[referrerWalletIndex].bonusBalance += 50;
          
          // Record referrer bonus transaction
          const referralTx: Transaction = {
            id: 'tx-' + generateId(),
            userId: referrerId,
            type: 'referral_bonus',
            amount: 50,
            walletType: 'bonus',
            description: `Referral Bonus: Invited ${user.name}`,
            createdAt: new Date().toISOString()
          };
          db.transactions.push(referralTx);

          // Referrer notification
          const referrerNotif: Notification = {
            id: 'notif-' + generateId(),
            userId: referrerId,
            title: 'Referral Bonus Credited!',
            message: `Congratulations! ${user.name} verified their phone. You have been credited KES 50 to your Bonus wallet.`,
            isRead: false,
            createdAt: new Date().toISOString()
          };
          db.notifications.push(referrerNotif);
        }

        // Add Referral connection record
        const newReferral: Referral = {
          id: 'ref-' + generateId(),
          referrerId,
          refereeId: userId,
          status: 'completed',
          bonusEarned: 50,
          createdAt: new Date().toISOString()
        };
        db.referrals.push(newReferral);
      }
    }

    saveDb(db);

    // Sign login token directly upon successful verification
    const token = signToken(userId, user.role);

    const response = NextResponse.json({
      success: true,
      message: 'Phone number verified successfully! Welcome Bonus of KES 150 credited.',
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        isVerified: true
      }
    });

    // Set cookie
    response.cookies.set({
      name: 'token',
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 // 7 days
    });

    return response;

  } catch (error) {
    console.error('OTP verification error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
