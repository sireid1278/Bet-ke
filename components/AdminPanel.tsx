'use client';

import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts';
import { Shield, Users, ArrowUpRight, ArrowDownLeft, Coins, TrendingUp, Plus, Activity, Ban, Check, Send, AlertTriangle, RefreshCw } from 'lucide-react';

interface AdminPanelProps {
  user: any;
  token: string;
}

export default function AdminPanel({ user, token }: AdminPanelProps) {
  const [stats, setStats] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [deposits, setDeposits] = useState<any[]>([]);
  const [withdrawals, setWithdrawals] = useState<any[]>([]);
  const [bets, setBets] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  // New sports event inputs
  const [sport, setSport] = useState('football');
  const [homeTeam, setHomeTeam] = useState('');
  const [awayTeam, setAwayTeam] = useState('');
  const [homeOdds, setHomeOdds] = useState('2.15');
  const [drawOdds, setDrawOdds] = useState('3.10');
  const [awayOdds, setAwayOdds] = useState('3.40');

  // Match settlement inputs
  const [settleEventId, setSettleEventId] = useState('');
  const [settleScore, setSettleScore] = useState('');

  // Manual bonus credit inputs
  const [targetUserId, setTargetUserId] = useState('');
  const [bonusAmount, setBonusAmount] = useState('');
  const [bonusDesc, setBonusDesc] = useState('');

  const fetchAdminStats = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/stats', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load admin stats');

      setStats(data.stats);
      setUsers(data.users || []);
      setDeposits(data.deposits || []);
      setWithdrawals(data.withdrawals || []);
      setBets(data.bets || []);
      setAuditLogs(data.auditLogs || []);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      const timer = setTimeout(() => {
        fetchAdminStats();
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [token]);

  const handleUserAction = async (targetId: string, action: 'suspend' | 'activate' | 'verify') => {
    setError('');
    setSuccess('');
    setActionLoading(true);

    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ action, targetUserId: targetId })
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error);

      setSuccess(`Successfully executed user action: ${action.toUpperCase()}`);
      fetchAdminStats();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleCreateSportsEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setActionLoading(true);

    try {
      const res = await fetch('/api/admin/sports', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          action: 'create',
          sport,
          homeTeam,
          awayTeam,
          homeOdds: Number(homeOdds),
          drawOdds: Number(drawOdds),
          awayOdds: Number(awayOdds)
        })
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error);

      setSuccess(`Sports event created: ${homeTeam} vs ${awayTeam}`);
      setHomeTeam('');
      setAwayTeam('');
      fetchAdminStats();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleResolveMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setActionLoading(true);

    try {
      const res = await fetch('/api/admin/sports', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          action: 'resolve',
          eventId: settleEventId,
          score: settleScore
        })
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error);

      setSuccess(data.message || 'Match resolved and bets settled successfully!');
      setSettleEventId('');
      setSettleScore('');
      fetchAdminStats();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleCreditBonus = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setActionLoading(true);

    try {
      const res = await fetch('/api/admin/bonus', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          targetUserId,
          amount: Number(bonusAmount),
          description: bonusDesc
        })
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error);

      setSuccess(`Credited KES ${bonusAmount} bonus successfully.`);
      setTargetUserId('');
      setBonusAmount('');
      setBonusDesc('');
      fetchAdminStats();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return <div className="py-12 text-center text-gray-500 text-xs">Loading Administration Console metrics...</div>;
  }

  // Formatting chart data
  const chartData = [
    { name: 'Deposits', KES: stats?.totalDeposits || 0 },
    { name: 'Withdrawals', KES: stats?.totalWithdrawals || 0 },
    { name: 'Stakes', KES: stats?.totalStakes || 0 },
    { name: 'Payouts', KES: stats?.totalPayouts || 0 },
    { name: 'Net House GGR', KES: stats?.netRevenue || 0 }
  ];

  return (
    <div className="space-y-4 text-gray-200" id="admin-dashboard-container">
      {/* Header Banner */}
      <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-xl p-4 flex flex-col md:flex-row justify-between items-start md:items-center gap-3 shadow-lg">
        <div className="space-y-0.5">
          <h3 className="text-sm font-black uppercase tracking-tight text-white flex items-center gap-1.5">
            <Shield className="w-4 h-4 text-yellow-500 animate-pulse" />
            BetKenya Admin Command Console
          </h3>
          <p className="text-[11px] text-gray-400">Authorized staff access only. Real-time transaction audits and control.</p>
        </div>
        <button
          onClick={fetchAdminStats}
          className="px-2.5 py-1 bg-[#0A0B0F] border border-gray-850 hover:border-yellow-500/30 rounded text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" /> REFRESH
        </button>
      </div>

      {/* Stats Board */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5" id="admin-stats-board">
        <div className="bg-[#12141B] border border-gray-800 rounded-xl p-3 text-center">
          <Users className="w-4 h-4 text-yellow-500 mx-auto mb-1.5" />
          <span className="block text-[8px] text-gray-500 uppercase tracking-wider font-bold">User base</span>
          <span className="text-lg font-black text-white font-mono">{stats?.totalUsers}</span>
          <span className="block text-[9px] text-yellow-500 font-bold mt-0.5">● {stats?.activeUsers} Active</span>
        </div>
        <div className="bg-[#12141B] border border-gray-800 rounded-xl p-3 text-center">
          <ArrowUpRight className="w-4 h-4 text-yellow-500 mx-auto mb-1.5" />
          <span className="block text-[8px] text-gray-500 uppercase tracking-wider font-bold">Deposits Log</span>
          <span className="text-lg font-black text-yellow-500 font-mono">KES {stats?.totalDeposits?.toLocaleString()}</span>
          <span className="block text-[9px] text-gray-500 mt-0.5">Processed successfully</span>
        </div>
        <div className="bg-[#12141B] border border-gray-800 rounded-xl p-3 text-center">
          <ArrowDownLeft className="w-4 h-4 text-rose-400 mx-auto mb-1.5" />
          <span className="block text-[8px] text-gray-500 uppercase tracking-wider font-bold">Withdrawals Log</span>
          <span className="text-lg font-black text-rose-400 font-mono">KES {stats?.totalWithdrawals?.toLocaleString()}</span>
          <span className="block text-[9px] text-gray-500 mt-0.5">Disbursed instantly</span>
        </div>
        <div className="bg-[#12141B] border border-gray-800 rounded-xl p-3 text-center relative overflow-hidden">
          <TrendingUp className="w-4 h-4 text-yellow-500 mx-auto mb-1.5" />
          <span className="block text-[8px] text-gray-500 uppercase tracking-wider font-bold">Gross GGR</span>
          <span className="text-lg font-black text-yellow-500 font-mono">KES {stats?.netRevenue?.toLocaleString()}</span>
          <span className={`block text-[9px] mt-0.5 font-bold ${stats?.netRevenue >= 0 ? 'text-yellow-500' : 'text-rose-400'}`}>
            {stats?.netRevenue >= 0 ? 'House Profit' : 'House Negative'}
          </span>
        </div>
      </div>

      {/* Alerts */}
      {error && (
        <div className="flex items-center gap-2 p-2.5 bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs rounded-lg">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="flex items-center gap-2 p-2.5 bg-yellow-500/10 border border-yellow-500/20 text-yellow-500 text-xs rounded-lg">
          <Check className="w-4 h-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {/* Charts section */}
      <div className="bg-[#12141B] border border-gray-800 rounded-xl p-4" id="revenue-analytics-chart">
        <h4 className="text-[10px] font-bold text-white mb-3 uppercase tracking-wider">Revenue Analytics &amp; Financial Report</h4>
        <div className="h-44">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1d202d" />
              <XAxis dataKey="name" stroke="#6b7280" fontSize={9} />
              <YAxis stroke="#6b7280" fontSize={9} />
              <Tooltip contentStyle={{ backgroundColor: '#12141B', borderColor: '#1f2937', color: '#fff', fontSize: 11 }} />
              <Bar dataKey="KES" fill="#eab308" radius={[2, 2, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* User & Match management controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Match creation */}
        <form onSubmit={handleCreateSportsEvent} className="lg:col-span-6 bg-[#12141B] border border-gray-800 rounded-xl p-4 space-y-3">
          <h4 className="text-[10px] font-bold text-white uppercase tracking-wider pb-2 border-b border-gray-850 flex items-center gap-1">
            <Plus className="w-3.5 h-3.5 text-yellow-500" /> Create New Sports Match
          </h4>
          
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[9px] font-bold text-gray-500 uppercase mb-0.5">Sport Type</label>
              <select
                className="w-full bg-[#0A0B0F] border border-gray-800 rounded py-1 px-2 text-xs text-white"
                value={sport}
                onChange={(e) => setSport(e.target.value)}
              >
                <option value="football">⚽ Football</option>
                <option value="basketball">🏀 Basketball</option>
                <option value="tennis">🎾 Tennis</option>
                <option value="rugby">🏉 Rugby</option>
                <option value="volleyball">🏐 Volleyball</option>
                <option value="esports">🎮 eSports</option>
              </select>
            </div>
            <div>
              <label className="block text-[9px] font-bold text-gray-500 uppercase mb-0.5">Start Time</label>
              <input
                type="datetime-local"
                className="w-full bg-[#0A0B0F] border border-gray-800 rounded py-1 px-2 text-xs text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[9px] font-bold text-gray-500 uppercase mb-0.5">Home Team</label>
              <input
                type="text"
                placeholder="e.g. Kenya Police FC"
                className="w-full bg-[#0A0B0F] border border-gray-800 rounded py-1 px-2 text-xs text-white"
                value={homeTeam}
                onChange={(e) => setHomeTeam(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="block text-[9px] font-bold text-gray-500 uppercase mb-0.5">Away Team</label>
              <input
                type="text"
                placeholder="e.g. KCB FC"
                className="w-full bg-[#0A0B0F] border border-gray-800 rounded py-1 px-2 text-xs text-white"
                value={awayTeam}
                onChange={(e) => setAwayTeam(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-[9px] font-bold text-gray-500 uppercase mb-0.5">Home Odds</label>
              <input
                type="number"
                step="0.01"
                className="w-full bg-[#0A0B0F] border border-gray-800 rounded py-1 px-2 text-xs text-white font-mono"
                value={homeOdds}
                onChange={(e) => setHomeOdds(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="block text-[9px] font-bold text-gray-500 uppercase mb-0.5">Draw Odds</label>
              <input
                type="number"
                step="0.01"
                className="w-full bg-[#0A0B0F] border border-gray-800 rounded py-1 px-2 text-xs text-white font-mono"
                value={drawOdds}
                onChange={(e) => setDrawOdds(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="block text-[9px] font-bold text-gray-500 uppercase mb-0.5">Away Odds</label>
              <input
                type="number"
                step="0.01"
                className="w-full bg-[#0A0B0F] border border-gray-800 rounded py-1 px-2 text-xs text-white font-mono"
                value={awayOdds}
                onChange={(e) => setAwayOdds(e.target.value)}
                required
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={actionLoading}
            className="w-full bg-yellow-500 hover:bg-yellow-400 text-black font-black py-1.5 px-4 rounded text-xs cursor-pointer transition-colors"
          >
            Create Match
          </button>
        </form>

        {/* Match settlement & manual bonus */}
        <div className="lg:col-span-6 space-y-4">
          {/* Settle matches */}
          <form onSubmit={handleResolveMatch} className="bg-[#12141B] border border-gray-800 rounded-xl p-4 space-y-3">
            <h4 className="text-[10px] font-bold text-white uppercase tracking-wider pb-2 border-b border-gray-855 flex items-center gap-1">
              <Activity className="w-3.5 h-3.5 text-yellow-500 animate-pulse" /> Settle Match &amp; Resolve Bets
            </h4>
            
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[9px] font-bold text-gray-500 uppercase mb-0.5">Select Event</label>
                <select
                  className="w-full bg-[#0A0B0F] border border-gray-800 rounded py-1 px-2 text-xs text-white"
                  value={settleEventId}
                  onChange={(e) => setSettleEventId(e.target.value)}
                  required
                >
                  <option value="">-- Choose active match --</option>
                  <option value="f1">⚽ Gor Mahia vs AFC Leopards</option>
                  <option value="f2">⚽ Tusker FC vs Bandari FC</option>
                  <option value="b1">🏀 Nairobi City Thunder vs KPA</option>
                  <option value="v1">🏐 Kenya Pipeline vs KCB</option>
                  <option value="f3">⚽ Kenya Police vs Kariobangi Sharks</option>
                </select>
              </div>

              <div>
                <label className="block text-[9px] font-bold text-gray-500 uppercase mb-0.5">Final Score (Home-Away)</label>
                <input
                  type="text"
                  placeholder="e.g. 2-1"
                  className="w-full bg-[#0A0B0F] border border-gray-800 rounded py-1 px-2 text-xs text-white font-mono"
                  value={settleScore}
                  onChange={(e) => setSettleScore(e.target.value)}
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={actionLoading || !settleEventId}
              className="w-full bg-yellow-500 hover:bg-yellow-400 text-black font-black py-1.5 px-4 rounded text-xs cursor-pointer transition-colors"
            >
              Resolve Match &amp; Settle Bets
            </button>
          </form>

          {/* Manual bonus credit */}
          <form onSubmit={handleCreditBonus} className="bg-[#12141B] border border-gray-800 rounded-xl p-4 space-y-3">
            <h4 className="text-[10px] font-bold text-white uppercase tracking-wider pb-2 border-b border-gray-855 flex items-center gap-1">
              <Send className="w-3.5 h-3.5 text-yellow-500" /> Distribute Manual Promo Bonus
            </h4>
            
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[9px] font-bold text-gray-500 uppercase mb-0.5">Target User ID</label>
                <select
                  className="w-full bg-[#0A0B0F] border border-gray-800 rounded py-1 px-2 text-xs text-white"
                  value={targetUserId}
                  onChange={(e) => setTargetUserId(e.target.value)}
                  required
                >
                  <option value="">-- Choose User --</option>
                  {users.filter(u => u.id !== user.id).map(u => (
                    <option key={u.id} value={u.id}>{u.name} ({u.phone})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[9px] font-bold text-gray-500 uppercase mb-0.5">Bonus Amount (KES)</label>
                <input
                  type="number"
                  placeholder="e.g. 500"
                  className="w-full bg-[#0A0B0F] border border-gray-800 rounded py-1 px-2 text-xs text-white font-mono"
                  value={bonusAmount}
                  onChange={(e) => setBonusAmount(e.target.value)}
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-[9px] font-bold text-gray-500 uppercase mb-0.5">Promo Description</label>
              <input
                type="text"
                placeholder="e.g. Birthday Promo, Loyalty Award"
                className="w-full bg-[#0A0B0F] border border-gray-800 rounded py-1 px-2 text-xs text-white"
                value={bonusDesc}
                onChange={(e) => setBonusDesc(e.target.value)}
                required
              />
            </div>

            <button
              type="submit"
              disabled={actionLoading || !targetUserId}
              className="w-full bg-yellow-500 hover:bg-yellow-400 text-black font-black py-1.5 px-4 rounded text-xs cursor-pointer transition-colors"
            >
              Credit Bonus Wallet
            </button>
          </form>
        </div>
      </div>

      {/* User administration list */}
      <div className="bg-[#12141B] border border-gray-800 rounded-xl p-4 space-y-3">
        <h4 className="text-[10px] font-bold text-white uppercase tracking-wider pb-2 border-b border-gray-850">
          User Directory &amp; Balance Control
        </h4>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[11px] border-collapse">
            <thead>
              <tr className="border-b border-gray-800 text-gray-500 uppercase font-bold">
                <th className="py-2">Name</th>
                <th className="py-2">Email</th>
                <th className="py-2">Phone</th>
                <th className="py-2">Main Wallet</th>
                <th className="py-2">Bonus Wallet</th>
                <th className="py-2">Verified</th>
                <th className="py-2">Status</th>
                <th className="py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-850 text-gray-300">
              {users.map((target) => (
                <tr key={target.id} className="hover:bg-black/20">
                  <td className="py-2.5 font-bold">{target.name}</td>
                  <td className="py-2.5 text-gray-400">{target.email}</td>
                  <td className="py-2.5 text-gray-400 font-mono">{target.phone}</td>
                  <td className="py-2.5 font-mono text-yellow-500 font-black">KES {target.wallet?.mainBalance?.toLocaleString()}</td>
                  <td className="py-2.5 font-mono text-amber-500 font-bold">KES {target.wallet?.bonusBalance?.toLocaleString()}</td>
                  <td className="py-2.5">
                    {target.isVerified ? (
                      <span className="px-1.5 py-0.5 bg-yellow-500/10 text-yellow-500 text-[8px] font-black rounded border border-yellow-500/20">YES</span>
                    ) : (
                      <button
                        onClick={() => handleUserAction(target.id, 'verify')}
                        className="px-1.5 py-0.5 bg-[#0A0B0F] border border-gray-800 hover:border-yellow-500/40 hover:text-yellow-500 text-[8px] font-black rounded cursor-pointer transition-colors"
                      >
                        MANUAL VERIFY
                      </button>
                    )}
                  </td>
                  <td className="py-2.5">
                    {target.status === 'suspended' ? (
                      <span className="px-1.5 py-0.5 bg-rose-500/10 text-rose-400 text-[8px] font-black rounded border border-rose-500/20">SUSPENDED</span>
                    ) : (
                      <span className="px-1.5 py-0.5 bg-yellow-500/10 text-yellow-500 text-[8px] font-black rounded border border-yellow-500/20">ACTIVE</span>
                    )}
                  </td>
                  <td className="py-2.5 text-right">
                    {target.status === 'suspended' ? (
                      <button
                        onClick={() => handleUserAction(target.id, 'activate')}
                        className="px-2 py-0.5 bg-yellow-500 hover:bg-yellow-400 text-black text-[9px] font-black rounded transition-colors cursor-pointer"
                      >
                        ACTIVATE
                      </button>
                    ) : (
                      <button
                        onClick={() => handleUserAction(target.id, 'suspend')}
                        className="px-2 py-0.5 bg-rose-600 hover:bg-rose-500 text-white text-[9px] font-black rounded transition-colors cursor-pointer"
                      >
                        SUSPEND
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* System security audit logs */}
      <div className="bg-[#12141B] border border-gray-800 rounded-xl p-4 space-y-3" id="audit-logs-panel">
        <h4 className="text-[10px] font-bold text-white uppercase tracking-wider pb-2 border-b border-gray-850">
          Chronological Security Audit Logs
        </h4>
        <div className="overflow-y-auto max-h-44" id="audit-logs-scroll-box">
          <table className="w-full text-left text-[11px] border-collapse">
            <thead>
              <tr className="border-b border-gray-800 text-gray-500 uppercase tracking-wider font-bold">
                <th className="py-1.5">Timestamp</th>
                <th className="py-1.5">Action Code</th>
                <th className="py-1.5">Log Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-850 text-gray-400 font-mono text-[10px]">
              {auditLogs.length === 0 ? (
                <tr>
                  <td colSpan={3} className="py-3 text-center text-gray-600">No audit logs available.</td>
                </tr>
              ) : (
                auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-black/10">
                    <td className="py-1.5 text-gray-500">{new Date(log.createdAt).toLocaleString()}</td>
                    <td className="py-1.5 text-white font-bold">{log.action}</td>
                    <td className="py-1.5 text-gray-400">{log.details}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
