import jwt from 'jsonwebtoken';
import { NextRequest } from 'next/server';
import { getDb, User } from './db';

const JWT_SECRET = process.env.JWT_SECRET || 'betting-platform-secret-key-12345';

export interface TokenPayload {
  userId: string;
  role: 'user' | 'admin';
  exp: number;
}

export function signToken(userId: string, role: 'user' | 'admin'): string {
  // Signs a token valid for 7 days
  return jwt.sign({ userId, role }, JWT_SECRET, { expiresIn: '7d' });
}

export function verifyToken(token: string): TokenPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as TokenPayload;
  } catch (error) {
    return null;
  }
}

/**
 * Extracts and verifies the token from the request cookies or Authorization header.
 */
export async function getCurrentUser(req: NextRequest): Promise<User | null> {
  let token = '';

  // 1. Try Authorization header
  const authHeader = req.headers.get('Authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.substring(7);
  }

  // 2. Try cookie
  if (!token) {
    const tokenCookie = req.cookies.get('token');
    if (tokenCookie) {
      token = tokenCookie.value;
    }
  }

  if (!token) return null;

  const payload = verifyToken(token);
  if (!payload) return null;

  const db = getDb();
  const user = db.users.find(u => u.id === payload.userId);
  if (!user || user.status === 'suspended') {
    return null;
  }

  return user;
}
