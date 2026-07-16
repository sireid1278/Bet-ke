import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { getDb, saveDb, generateId, User, Wallet, AuditLog } from '@/lib/db';

export async function POST(req: NextRequest) {
  try {
    const { name, email, phone, password, referralCode } = await req.json();

    if (!name || !email || !phone || !password) {
      return NextResponse.json({ error: 'All fields are required.' }, { status: 400 });
    }

    // Standard phone normalization (e.g., ensure starts with +254 or 07...)
    let normalizedPhone = phone.trim();
    if (normalizedPhone.startsWith('0')) {
      normalizedPhone = '+254' + normalizedPhone.substring(1);
    } else if (!normalizedPhone.startsWith('+')) {
      normalizedPhone = '+' + normalizedPhone;
    }

    const db = getDb();

    // Check duplicate email or phone
    const emailExists = db.users.some(u => u.email.toLowerCase() === email.toLowerCase());
    const phoneExists = db.users.some(u => u.phone === normalizedPhone);

    if (emailExists) {
      return NextResponse.json({ error: 'Email already registered.' }, { status: 400 });
    }
    if (phoneExists) {
      return NextResponse.json({ error: 'Phone number already registered.' }, { status: 400 });
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 10);

    const userId = 'user-' + generateId();
    
    // Generate simple 6-digit OTP
    const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
    const otpExpires = new Date(Date.now() + 15 * 60000).toISOString(); // 15 mins expiry

    // Process referral if code is provided
    let referredBy: string | undefined = undefined;
    if (referralCode) {
      const referrer = db.users.find(u => u.id === referralCode || u.phone === referralCode);
      if (referrer) {
        referredBy = referrer.id;
      }
    }

    const newUser: User = {
      id: userId,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      phone: normalizedPhone,
      passwordHash,
      role: 'user',
      status: 'active',
      isVerified: false,
      otpCode,
      otpExpires,
      referredBy,
      createdAt: new Date().toISOString()
    };

    const newWallet: Wallet = {
      userId,
      mainBalance: 0,
      bonusBalance: 0,
      totalDeposits: 0,
      totalWithdrawals: 0,
      totalWinnings: 0
    };

    // Log registration
    const newLog: AuditLog = {
      id: 'log-' + generateId(),
      userId,
      action: 'USER_REGISTERED',
      details: `User registered with phone: ${normalizedPhone}`,
      createdAt: new Date().toISOString()
    };

    db.users.push(newUser);
    db.wallets.push(newWallet);
    db.auditLogs.push(newLog);

    saveDb(db);

    // In production we would send an SMS, here we return the OTP for simple testing!
    return NextResponse.json({
      success: true,
      message: 'Registration successful. Verify your phone using OTP.',
      userId,
      otpCode // Returning the OTP directly so the user can easily copy and complete verification in testing
    });

  } catch (error) {
    console.error('Registration error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
