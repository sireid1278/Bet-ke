import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { getDb } from '@/lib/db';

export async function GET(req: NextRequest) {
  try {
    const adminUser = await getCurrentUser(req);

    if (!adminUser || adminUser.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized. Admin access only.' }, { status: 403 });
    }

    const db = getDb();

    // 1. Calculate stats
    const totalUsers = db.users.filter(u => u.role === 'user').length;
    const activeUsers = db.users.filter(u => u.role === 'user' && u.status === 'active').length;
    const suspendedUsers = db.users.filter(u => u.role === 'user' && u.status === 'suspended').length;
    const verifiedUsers = db.users.filter(u => u.role === 'user' && u.isVerified).length;

    // Financial calculations
    const totalDeposits = db.deposits
      .filter(d => d.status === 'completed')
      .reduce((sum, d) => sum + d.amount, 0);

    const totalWithdrawals = db.withdrawals
      .filter(w => w.status === 'completed')
      .reduce((sum, w) => sum + w.amount, 0);

    const totalBetsPlaced = db.bets.length;
    const totalBetsWon = db.bets.filter(b => b.status === 'won').length;
    const totalBetsLost = db.bets.filter(b => b.status === 'lost').length;
    const totalBetsPending = db.bets.filter(b => b.status === 'pending').length;

    const totalStakes = db.bets.reduce((sum, b) => sum + b.amount, 0);
    const totalPayouts = db.bets
      .filter(b => b.status === 'won')
      .reduce((sum, b) => sum + b.possibleWin, 0);

    // GGR (Gross Gaming Revenue) = Stakes - Payouts
    const netRevenue = totalStakes - totalPayouts;

    // Get lists for tables
    const usersList = db.users.map(u => {
      const wallet = db.wallets.find(w => w.userId === u.id);
      return {
        id: u.id,
        name: u.name,
        email: u.email,
        phone: u.phone,
        status: u.status,
        isVerified: u.isVerified,
        createdAt: u.createdAt,
        wallet: wallet || { mainBalance: 0, bonusBalance: 0 }
      };
    });

    const recentDeposits = [...db.deposits]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 100);

    const recentWithdrawals = [...db.withdrawals]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 100);

    const recentBets = [...db.bets]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 100);

    const recentAuditLogs = [...db.auditLogs]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 100);

    return NextResponse.json({
      success: true,
      stats: {
        totalUsers,
        activeUsers,
        suspendedUsers,
        verifiedUsers,
        totalDeposits,
        totalWithdrawals,
        totalBetsPlaced,
        totalBetsWon,
        totalBetsLost,
        totalBetsPending,
        totalStakes,
        totalPayouts,
        netRevenue
      },
      users: usersList,
      deposits: recentDeposits,
      withdrawals: recentWithdrawals,
      bets: recentBets,
      auditLogs: recentAuditLogs
    });

  } catch (error) {
    console.error('Admin stats error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
