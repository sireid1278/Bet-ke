'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Shield, Coins, Wallet, History, Bell, Percent, Settings, LogOut, LogIn, Eye, CheckCircle, Award, Activity, Menu, Plus, Play, RefreshCw, X } from 'lucide-react';
import AuthModals from '@/components/AuthModals';
import WalletPanel from '@/components/WalletPanel';
import CasinoGames from '@/components/CasinoGames';
import AdminPanel from '@/components/AdminPanel';
import BetSlip from '@/components/BetSlip';

interface SelectionItem {
  eventId: string;
  sport: string;
  homeTeam: string;
  awayTeam: string;
  market: '1' | 'X' | '2';
  odds: number;
}

export default function Home() {
  // Navigation & Page views
  const [navTab, setNavTab] = useState<'sports' | 'casino' | 'wallet' | 'bethistory' | 'admin'>('sports');
  const [selectedSport, setSelectedSport] = useState<string>('all');
  
  // Auth state
  const [user, setUser] = useState<any>(null);
  const [wallet, setWallet] = useState<any>(null);
  const [token, setToken] = useState<string>('');
  
  // Active odds / match boards
  const [sportsEvents, setSportsEvents] = useState<any[]>([]);
  const [betSlip, setBetSlip] = useState<SelectionItem[]>([]);
  const [betHistory, setBetHistory] = useState<any[]>([]);

  // Modals & Panels
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'forgot' | 'verify'>('login');
  
  // Loaded transactions & notifications
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);

  const fetchProfile = async (tk: string) => {
    try {
      const res = await fetch('/api/auth/profile', {
        headers: { 'Authorization': `Bearer ${tk}` }
      });
      const data = await res.json();
      if (data.success) {
        setUser(data.user);
        setWallet(data.wallet);
        fetchNotifications(tk);
        fetchBetHistory(tk);
      } else {
        // Clear stale token
        localStorage.removeItem('token');
        setToken('');
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchSportsEvents = async () => {
    try {
      const res = await fetch('/api/sports/events');
      const data = await res.json();
      if (data.success) {
        setSportsEvents(data.sportsEvents);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchNotifications = async (tk: string) => {
    try {
      const res = await fetch('/api/notifications', {
        headers: { 'Authorization': `Bearer ${tk}` }
      });
      const data = await res.json();
      if (data.success) {
        setNotifications(data.notifications);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchBetHistory = async (tk: string) => {
    try {
      const res = await fetch('/api/bets/history', {
        headers: { 'Authorization': `Bearer ${tk}` }
      });
      const data = await res.json();
      if (data.success) {
        setBetHistory(data.bets);
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Initial mount load
  useEffect(() => {
    const interval = setInterval(() => {
      fetchSportsEvents();
    }, 4000);

    const timer = setTimeout(() => {
      const localToken = localStorage.getItem('token');
      if (localToken) {
        setToken(localToken);
        fetchProfile(localToken);
      }
      fetchSportsEvents();
    }, 0);

    return () => {
      clearInterval(interval);
      clearTimeout(timer);
    };
  }, []);

  const handleMarkNotificationsRead = async () => {
    if (!token) return;
    try {
      const res = await fetch('/api/notifications', {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        fetchNotifications(token);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    setUser(null);
    setWallet(null);
    setToken('');
    setNavTab('sports');
  };

  const handleAuthSuccess = (loggedUser: any, tk: string) => {
    setUser(loggedUser);
    setToken(tk);
    fetchProfile(tk);
  };

  const handleAddSelection = (event: any, market: '1' | 'X' | '2') => {
    const odds = market === '1' ? event.homeOdds : market === 'X' ? event.drawOdds : event.awayOdds;
    
    const newSelection: SelectionItem = {
      eventId: event.id,
      sport: event.sport,
      homeTeam: event.homeTeam,
      awayTeam: event.awayTeam,
      market,
      odds
    };

    // Replace if selection on the same match already exists
    setBetSlip(prev => {
      const filtered = prev.filter(sel => sel.eventId !== event.id);
      return [...filtered, newSelection];
    });
  };

  const handleRemoveSelection = (eventId: string) => {
    setBetSlip(prev => prev.filter(sel => sel.eventId !== eventId));
  };

  const hasUnreadNotifications = notifications.some(n => !n.isRead);

  // Filters sports based on tab selections
  const filteredMatches = sportsEvents.filter(match => {
    if (selectedSport === 'all') return true;
    return match.sport === selectedSport;
  });

  const liveMatches = filteredMatches.filter(m => m.status === 'live');
  const preMatchMatches = filteredMatches.filter(m => m.status === 'pre-match');

  const getOddsButtonClass = (eventId: string, market: '1' | 'X' | '2') => {
    const isSelected = betSlip.some(sel => sel.eventId === eventId && sel.market === market);
    return isSelected
      ? "bg-yellow-500/15 border-yellow-500 text-yellow-500 rounded-lg py-1.5 px-2 text-center transition-all cursor-pointer border font-mono shadow-[0_0_8px_rgba(245,158,11,0.15)]"
      : "bg-black/40 border-gray-800 hover:border-yellow-500/50 hover:text-yellow-500 text-gray-400 rounded-lg py-1.5 px-2 text-center transition-all cursor-pointer border font-mono";
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#0A0B0F]" id="app-root-layout">
      {/* Header Banner Navigation */}
      <header className="bg-[#12141B] border-b border-gray-800 sticky top-0 z-40 px-4 py-2.5" id="header-bar">
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          {/* Logo */}
          <div className="flex items-center gap-2 cursor-pointer" onClick={() => setNavTab('sports')}>
            <div className="w-8.5 h-8.5 bg-yellow-500 rounded-lg flex items-center justify-center font-black text-[#0A0B0F] text-base tracking-wider hover:rotate-6 transition-all shadow-[0_0_12px_rgba(245,158,11,0.25)]">
              BK
            </div>
            <div>
              <span className="font-black text-yellow-500 text-base block tracking-tighter italic leading-none">BETKE.254</span>
              <span className="text-[8px] text-gray-500 block uppercase font-bold tracking-widest leading-none mt-0.5">PREMIER SPORTS & CASINO</span>
            </div>
          </div>

          {/* Nav links (Desktop) */}
          <nav className="hidden md:flex items-center gap-1 bg-[#0A0B0F] border border-gray-800 p-0.5 rounded-lg">
            <button
              onClick={() => setNavTab('sports')}
              className={`px-3 py-1.5 text-xs font-bold uppercase rounded tracking-wider transition-all cursor-pointer ${
                navTab === 'sports' ? 'bg-[#12141B] text-yellow-500 border border-gray-800 shadow-sm' : 'text-gray-400 hover:text-white'
              }`}
            >
              Sports Betting
            </button>
            <button
              onClick={() => setNavTab('casino')}
              className={`px-3 py-1.5 text-xs font-bold uppercase rounded tracking-wider transition-all cursor-pointer ${
                navTab === 'casino' ? 'bg-[#12141B] text-yellow-500 border border-gray-800 shadow-sm' : 'text-gray-400 hover:text-white'
              }`}
            >
              Casino Games
            </button>
            {user && (
              <button
                onClick={() => setNavTab('wallet')}
                className={`px-3 py-1.5 text-xs font-bold uppercase rounded tracking-wider transition-all cursor-pointer ${
                  navTab === 'wallet' ? 'bg-[#12141B] text-yellow-500 border border-gray-800 shadow-sm' : 'text-gray-400 hover:text-white'
                }`}
              >
                M-Pesa Wallet
              </button>
            )}
            {user && (
              <button
                onClick={() => setNavTab('bethistory')}
                className={`px-3 py-1.5 text-xs font-bold uppercase rounded tracking-wider transition-all cursor-pointer ${
                  navTab === 'bethistory' ? 'bg-[#12141B] text-yellow-500 border border-gray-800 shadow-sm' : 'text-gray-400 hover:text-white'
                }`}
              >
                Bet History
              </button>
            )}
            {user?.role === 'admin' && (
              <button
                onClick={() => setNavTab('admin')}
                className={`px-3 py-1.5 text-xs font-bold uppercase rounded tracking-wider transition-all cursor-pointer ${
                  navTab === 'admin' ? 'bg-[#12141B] text-red-500 border border-red-500/10' : 'text-gray-400 hover:text-white'
                }`}
              >
                Admin Board
              </button>
            )}
          </nav>

          {/* User Controls Panel */}
          <div className="flex items-center gap-2.5">
            {user ? (
              <div className="flex items-center gap-2.5" id="header-user-controls">
                {/* Balance Summary Display */}
                <div
                  className="bg-[#0A0B0F] border border-gray-800 px-3 py-1 rounded-lg text-right cursor-pointer hover:border-yellow-500/30 transition-all"
                  onClick={() => setNavTab('wallet')}
                >
                  <span className="text-[8px] text-gray-500 block uppercase font-bold tracking-wider leading-none">Main Balance</span>
                  <span className="text-xs font-bold text-yellow-500 font-mono mt-0.5 block">
                    KES {wallet?.mainBalance?.toLocaleString() || '0'}
                  </span>
                </div>

                {/* Notifications Icon Button */}
                <div className="relative">
                  <button
                    onClick={() => { setNotifOpen(!notifOpen); handleMarkNotificationsRead(); }}
                    className="p-1.5 bg-[#0A0B0F] border border-gray-800 hover:border-gray-700 text-gray-400 hover:text-white rounded-lg transition-all cursor-pointer relative"
                  >
                    <Bell className="w-4 h-4" />
                    {hasUnreadNotifications && (
                      <span className="absolute top-1 right-1 w-2 h-2 bg-yellow-500 rounded-full border border-[#12141B] animate-ping"></span>
                    )}
                  </button>
                  
                  {/* Notifications List Popup */}
                  <AnimatePresence>
                    {notifOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 10 }}
                        className="absolute right-0 mt-2.5 w-76 bg-[#12141B] border border-gray-800 rounded-xl p-3.5 shadow-2xl z-50 space-y-2.5"
                      >
                        <div className="flex justify-between items-center border-b border-gray-800 pb-1.5">
                          <span className="font-bold text-[10px] text-white uppercase tracking-wider">Alerts & Notifications</span>
                          <button onClick={() => setNotifOpen(false)} className="text-gray-500 hover:text-white">
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="space-y-1.5 max-h-52 overflow-y-auto">
                          {notifications.length === 0 ? (
                            <p className="text-[11px] text-gray-500 text-center py-3">No active notifications.</p>
                          ) : (
                            notifications.map((n) => (
                              <div key={n.id} className="p-2 bg-[#0A0B0F] border border-gray-800/80 rounded-lg relative">
                                {!n.isRead && <span className="absolute top-2 right-2 w-1.5 h-1.5 bg-yellow-400 rounded-full"></span>}
                                <span className="block text-[10px] font-bold text-white">{n.title}</span>
                                <p className="text-[9px] text-gray-400 mt-0.5 leading-relaxed">{n.message}</p>
                                <span className="block text-[8px] text-gray-500 font-mono mt-1">{new Date(n.createdAt).toLocaleDateString()}</span>
                              </div>
                            ))
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Logout Button */}
                <button
                  onClick={handleLogout}
                  className="p-1.5 bg-[#0A0B0F] border border-gray-800 hover:border-rose-500/30 text-gray-400 hover:text-rose-400 rounded-lg transition-all cursor-pointer"
                  title="Sign Out"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex gap-1.5">
                <button
                  onClick={() => { setAuthMode('login'); setAuthOpen(true); }}
                  className="px-3 py-1.5 bg-[#0A0B0F] border border-gray-800 hover:border-gray-700 text-gray-200 text-xs font-bold uppercase rounded-lg transition-all cursor-pointer flex items-center gap-1"
                >
                  <LogIn className="w-3.5 h-3.5" /> Sign In
                </button>
                <button
                  onClick={() => { setAuthMode('register'); setAuthOpen(true); }}
                  className="px-3 py-1.5 bg-yellow-500 hover:bg-yellow-400 text-[#0A0B0F] text-xs font-bold uppercase rounded-lg transition-all cursor-pointer shadow-sm hover:shadow-[0_0_12px_rgba(245,158,11,0.25)]"
                >
                  Register
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Core Body */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 py-4" id="main-content-layout">
        {/* VIEW: Sports Betting */}
        {navTab === 'sports' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4" id="sports-view-grid">
            
            {/* Matches Board Left Column */}
            <div className="lg:col-span-8 space-y-4">
              
              {/* Sports Filters Selectors */}
              <div className="flex gap-1 overflow-x-auto scrollbar-none pb-1.5 border-b border-gray-800/60" id="sports-filters-bar">
                {[
                  { id: 'all', label: '🌍 All' },
                  { id: 'football', label: '⚽ Football' },
                  { id: 'basketball', label: '🏀 Basketball' },
                  { id: 'tennis', label: '🎾 Tennis' },
                  { id: 'rugby', label: '🏉 Rugby' },
                  { id: 'volleyball', label: '🏐 Volleyball' },
                  { id: 'esports', label: '🎮 eSports' }
                ].map((sport) => (
                  <button
                    key={sport.id}
                    onClick={() => setSelectedSport(sport.id)}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer shrink-0 ${
                      selectedSport === sport.id
                        ? 'bg-yellow-500/10 border border-yellow-500/30 text-yellow-500'
                        : 'border border-transparent text-gray-400 hover:text-white'
                    }`}
                  >
                    {sport.label}
                  </button>
                ))}
              </div>

              {/* SECTION: LIVE BETTING */}
              <div className="space-y-2.5" id="live-betting-board">
                <h4 className="text-[10px] font-black text-yellow-500 uppercase tracking-wider flex items-center gap-1 pl-1">
                  <span className="w-1.5 h-1.5 bg-yellow-400 rounded-full animate-ping shrink-0"></span>
                  ● Live Betting Ticker
                </h4>

                {liveMatches.length === 0 ? (
                  <div className="py-4 text-center text-gray-500 text-[11px] bg-[#12141B] border border-gray-800/80 rounded-xl">
                    No active live matches in selected sports filter.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {liveMatches.map((event) => (
                      <div
                        key={event.id}
                        className="bg-[#12141B] border border-gray-800/80 rounded-xl p-3 flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3 hover:border-gray-700 transition-all"
                        id={`match-${event.id}`}
                      >
                        {/* Match info details */}
                        <div className="flex-1 space-y-0.5">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[9px] text-gray-500 uppercase tracking-wider font-extrabold capitalize">{event.sport}</span>
                            <span className="px-1 py-0.2 bg-red-600 text-white text-[8px] font-black rounded uppercase tracking-wide">Live</span>
                            <span className="text-[9px] font-mono text-gray-400 font-semibold">{event.minute}&apos;</span>
                          </div>
                          
                          <div className="flex justify-between items-center pr-3">
                            <span className="text-xs font-semibold text-white">{event.homeTeam} vs {event.awayTeam}</span>
                            <span className="text-xs font-black font-mono text-yellow-500 bg-black/40 px-1.5 py-0.5 rounded border border-gray-850">{event.score}</span>
                          </div>
                        </div>

                        {/* Odds columns */}
                        <div className="grid grid-cols-3 gap-1.5 shrink-0 md:w-56" id={`odds-${event.id}`}>
                          {/* Home win */}
                          <button
                            onClick={() => handleAddSelection(event, '1')}
                            className={getOddsButtonClass(event.id, '1')}
                          >
                            <span className="block text-[8px] text-gray-500 uppercase font-bold">1</span>
                            <span className="text-xs font-black text-white">{event.homeOdds.toFixed(2)}</span>
                          </button>
                          {/* Draw */}
                          <button
                            onClick={() => handleAddSelection(event, 'X')}
                            className={getOddsButtonClass(event.id, 'X')}
                          >
                            <span className="block text-[8px] text-gray-500 uppercase font-bold">X</span>
                            <span className="text-xs font-black text-white">{event.drawOdds.toFixed(2)}</span>
                          </button>
                          {/* Away win */}
                          <button
                            onClick={() => handleAddSelection(event, '2')}
                            className={getOddsButtonClass(event.id, '2')}
                          >
                            <span className="block text-[8px] text-gray-500 uppercase font-bold">2</span>
                            <span className="text-xs font-black text-white">{event.awayOdds.toFixed(2)}</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* SECTION: PRE-MATCH BETTING */}
              <div className="space-y-2.5" id="prematch-betting-board">
                <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-wider pl-1">
                  📅 Upcoming Fixtures (Pre-match)
                </h4>

                {preMatchMatches.length === 0 ? (
                  <div className="py-4 text-center text-gray-500 text-[11px] bg-[#12141B] border border-gray-800/80 rounded-xl">
                    No upcoming matches listed in selected sports filter.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {preMatchMatches.map((event) => (
                      <div
                        key={event.id}
                        className="bg-[#12141B]/60 border border-gray-850/80 rounded-xl p-3 flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3 hover:border-gray-800 hover:bg-[#12141B] transition-all"
                        id={`match-${event.id}`}
                      >
                        {/* Match Details */}
                        <div className="flex-1 space-y-0.5">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[9px] text-gray-500 uppercase tracking-wider font-extrabold capitalize">{event.sport}</span>
                            <span className="text-[9px] text-gray-500 font-mono">{new Date(event.startTime).toLocaleString()}</span>
                          </div>
                          <span className="text-xs font-semibold text-white block">{event.homeTeam} vs {event.awayTeam}</span>
                        </div>

                        {/* Odds columns */}
                        <div className="grid grid-cols-3 gap-1.5 shrink-0 md:w-56" id={`odds-${event.id}`}>
                          <button
                            onClick={() => handleAddSelection(event, '1')}
                            className={getOddsButtonClass(event.id, '1')}
                          >
                            <span className="block text-[8px] text-gray-500 uppercase font-bold">1</span>
                            <span className="text-xs font-black text-white">{event.homeOdds.toFixed(2)}</span>
                          </button>
                          <button
                            onClick={() => handleAddSelection(event, 'X')}
                            className={getOddsButtonClass(event.id, 'X')}
                          >
                            <span className="block text-[8px] text-gray-500 uppercase font-bold">X</span>
                            <span className="text-xs font-black text-white">{event.drawOdds.toFixed(2)}</span>
                          </button>
                          <button
                            onClick={() => handleAddSelection(event, '2')}
                            className={getOddsButtonClass(event.id, '2')}
                          >
                            <span className="block text-[8px] text-gray-500 uppercase font-bold">2</span>
                            <span className="text-xs font-black text-white">{event.awayOdds.toFixed(2)}</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Bet Slip Right Column Sidebar */}
            <div className="lg:col-span-4" id="betslip-sidebar">
              <BetSlip
                selections={betSlip}
                onRemoveSelection={handleRemoveSelection}
                onClearSlip={() => setBetSlip([])}
                token={token}
                onRefreshWallet={() => fetchProfile(token)}
              />
            </div>
          </div>
        )}

        {/* VIEW: Casino Suite */}
        {navTab === 'casino' && (
          <CasinoGames
            user={user}
            wallet={wallet}
            token={token}
            onRefreshWallet={() => fetchProfile(token)}
          />
        )}

        {/* VIEW: Wallet Controls */}
        {navTab === 'wallet' && user && (
          <WalletPanel
            user={user}
            wallet={wallet}
            token={token}
            onRefreshWallet={() => fetchProfile(token)}
          />
        )}

        {/* VIEW: Bet History */}
        {navTab === 'bethistory' && user && (
          <div className="bg-[#12141B] border border-gray-800 rounded-xl p-4 md:p-5 shadow-xl animate-fade-in" id="bethistory-view">
            <h3 className="text-sm font-bold text-white mb-4 flex items-center gap-1.5 border-b border-gray-850 pb-3">
              <History className="w-4 h-4 text-yellow-500" />
              Your Complete Sports Bet History
            </h3>

            <div className="overflow-x-auto">
              {betHistory.length === 0 ? (
                <div className="py-12 text-center text-gray-500 text-xs">
                  No sports bets recorded. Go select some matches from the dashboard and place a ticket!
                </div>
              ) : (
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-gray-800 text-gray-500 uppercase font-bold tracking-wider text-[10px]">
                      <th className="py-2.5">Date Placed</th>
                      <th className="py-2.5">Bet Details</th>
                      <th className="py-2.5 font-mono">Odds</th>
                      <th className="py-2.5 font-mono">Stake</th>
                      <th className="py-2.5 font-mono">Possible Return</th>
                      <th className="py-2.5 text-right">Settlement Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-800/40 text-gray-300">
                    {betHistory.map((bet) => (
                      <tr key={bet.id} className="hover:bg-gray-900/10">
                        <td className="py-3 text-gray-500 font-mono text-[11px]">{new Date(bet.createdAt).toLocaleString()}</td>
                        <td className="py-3 space-y-0.5 max-w-sm">
                          {bet.selections.map((sel: any, idx: number) => (
                            <div key={idx} className="text-xs text-gray-300 font-semibold flex items-center gap-1">
                              <span className="text-[9px] text-gray-500 uppercase font-bold">[{sel.sport}]</span>
                              <span>{sel.homeTeam} vs {sel.awayTeam}</span>
                              <span className="text-[10px] text-yellow-500 font-mono">({sel.market === '1' ? 'Home' : sel.market === 'X' ? 'Draw' : 'Away'} @ {sel.odds})</span>
                            </div>
                          ))}
                        </td>
                        <td className="py-3 font-mono text-gray-400">{bet.odds.toFixed(2)}</td>
                        <td className="py-3 font-mono">KES {bet.amount.toLocaleString()}</td>
                        <td className="py-3 font-mono font-bold text-yellow-500">KES {bet.possibleWin.toLocaleString()}</td>
                        <td className="py-3 text-right">
                          {bet.status === 'pending' && (
                            <span className="px-2 py-0.5 bg-amber-500/15 border border-amber-500/20 text-amber-500 text-[9px] font-bold rounded uppercase">Pending Match</span>
                          )}
                          {bet.status === 'won' && (
                            <span className="px-2 py-0.5 bg-yellow-500/15 border border-yellow-500/20 text-yellow-500 text-[9px] font-bold rounded uppercase">Won Ticket 🎉</span>
                          )}
                          {bet.status === 'lost' && (
                            <span className="px-2 py-0.5 bg-rose-500/15 border border-rose-500/20 text-rose-400 text-[9px] font-bold rounded uppercase">Lost</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {/* VIEW: Staff Admin Panel */}
        {navTab === 'admin' && user?.role === 'admin' && (
          <AdminPanel user={user} token={token} />
        )}
      </main>

      {/* Footer Branding Margins */}
      <footer className="bg-[#0A0B0F] border-t border-gray-900 py-6 px-4 mt-12 text-center text-xs text-gray-600 space-y-2">
        <p className="font-semibold text-gray-500">© 2026 BetKenya. All rights reserved.</p>
        <p className="max-w-xl mx-auto leading-relaxed text-[10px] text-gray-600">
          BetKenya is fully licensed and regulated by the Betting Control and Licensing Board of Kenya (BCLB). Responsible sports betting and casino gaming are strictly encouraged. Access restricted to citizens aged 18 and older. M-Pesa is a registered trademark of Safaricom PLC.
        </p>
      </footer>

      {/* Mobile Sticky Bottom Tab Bar */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 bg-[#12141B]/95 backdrop-blur-lg border-t border-gray-800 flex justify-around items-center py-2.5 z-40 text-gray-400 px-2" id="mobile-navigation-rail">
        <button
          onClick={() => setNavTab('sports')}
          className={`flex flex-col items-center gap-1 text-[10px] font-bold uppercase tracking-wider ${navTab === 'sports' ? 'text-yellow-500' : 'text-gray-400'}`}
        >
          <span>⚽</span> Sports
        </button>
        <button
          onClick={() => setNavTab('casino')}
          className={`flex flex-col items-center gap-1 text-[10px] font-bold uppercase tracking-wider ${navTab === 'casino' ? 'text-yellow-500' : 'text-gray-400'}`}
        >
          <span>🎰</span> Casino
        </button>
        {user && (
          <button
            onClick={() => setNavTab('wallet')}
            className={`flex flex-col items-center gap-1 text-[10px] font-bold uppercase tracking-wider ${navTab === 'wallet' ? 'text-yellow-500' : 'text-gray-400'}`}
          >
            <span>💳</span> Wallet
          </button>
        )}
        {user && (
          <button
            onClick={() => setNavTab('bethistory')}
            className={`flex flex-col items-center gap-1 text-[10px] font-bold uppercase tracking-wider ${navTab === 'bethistory' ? 'text-yellow-500' : 'text-gray-400'}`}
          >
            <span>📜</span> Bets
          </button>
        )}
        {user?.role === 'admin' && (
          <button
            onClick={() => setNavTab('admin')}
            className={`flex flex-col items-center gap-1 text-[10px] font-bold uppercase tracking-wider ${navTab === 'admin' ? 'text-red-500' : 'text-gray-400'}`}
          >
            <span>🛡️</span> Admin
          </button>
        )}
      </div>

      {/* Unified Authentication Modals */}
      <AuthModals
        isOpen={authOpen}
        onClose={() => setAuthOpen(false)}
        initialMode={authMode}
        onSuccess={handleAuthSuccess}
      />
    </div>
  );
}
