import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { getDb, saveDb, generateId, AuditLog } from '@/lib/db';

export async function POST(req: NextRequest) {
  try {
    const { loginId } = await req.json();

    if (!loginId) {
      return NextResponse.json({ error: 'Email or phone number is required.' }, { status: 400 });
    }

    const trimmedLoginId = loginId.trim();
    let normalizedPhone = trimmedLoginId;
    if (normalizedPhone.startsWith('0')) {
      normalizedPhone = '+254' + normalizedPhone.substring(1);
    } else if (normalizedPhone.startsWith('7') || normalizedPhone.startsWith('1')) {
      normalizedPhone = '+254' + normalizedPhone;
    }

    const db = getDb();
    const userIndex = db.users.findIndex(u => 
      u.email.toLowerCase() === trimmedLoginId.toLowerCase() || 
      u.phone === trimmedLoginId ||
      u.phone === normalizedPhone
    );

    if (userIndex === -1) {
      return NextResponse.json({ error: 'User not found.' }, { status: 444 });
    }

    const user = db.users[userIndex];

    // Generate a temporary new password for easy testing
    const tempPassword = 'Reset' + Math.floor(100000 + Math.random() * 900000).toString() + '!';
    const passwordHash = await bcrypt.hash(tempPassword, 10);

    db.users[userIndex].passwordHash = passwordHash;

    const resetLog: AuditLog = {
      id: 'log-' + generateId(),
      userId: user.id,
      action: 'PASSWORD_RESET_REQUESTED',
      details: 'User password reset completed via self-service simulation.',
      createdAt: new Date().toISOString()
    };
    db.auditLogs.push(resetLog);
    saveDb(db);

    return NextResponse.json({
      success: true,
      message: 'Password reset simulation successful.',
      tempPassword // Return it so the user can immediately log in with the new password
    });

  } catch (error) {
    console.error('Password reset error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
