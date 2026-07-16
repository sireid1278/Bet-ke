import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { getDb, saveDb, generateId, AuditLog } from '@/lib/db';
import { signToken } from '@/lib/auth';

export async function POST(req: NextRequest) {
  try {
    const { loginId, password } = await req.json(); // loginId can be email or phone

    if (!loginId || !password) {
      return NextResponse.json({ error: 'Login ID (email or phone) and password are required.' }, { status: 400 });
    }

    const trimmedLoginId = loginId.trim();
    let normalizedPhone = trimmedLoginId;
    if (normalizedPhone.startsWith('0')) {
      normalizedPhone = '+254' + normalizedPhone.substring(1);
    } else if (normalizedPhone.startsWith('7') || normalizedPhone.startsWith('1')) {
      normalizedPhone = '+254' + normalizedPhone;
    }

    const db = getDb();
    const user = db.users.find(u => 
      u.email.toLowerCase() === trimmedLoginId.toLowerCase() || 
      u.phone === trimmedLoginId ||
      u.phone === normalizedPhone
    );

    if (!user) {
      return NextResponse.json({ error: 'Invalid login credentials.' }, { status: 400 });
    }

    if (user.status === 'suspended') {
      return NextResponse.json({ error: 'Your account has been suspended. Please contact customer support.' }, { status: 403 });
    }

    // Verify password
    const isPasswordMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordMatch) {
      return NextResponse.json({ error: 'Invalid login credentials.' }, { status: 400 });
    }

    // Sign login token
    const token = signToken(user.id, user.role);

    // Record login log
    const loginLog: AuditLog = {
      id: 'log-' + generateId(),
      userId: user.id,
      action: 'USER_LOGGED_IN',
      details: `User logged in successfully (${user.email})`,
      createdAt: new Date().toISOString()
    };
    db.auditLogs.push(loginLog);
    saveDb(db);

    const response = NextResponse.json({
      success: true,
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        isVerified: user.isVerified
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
    console.error('Login error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
