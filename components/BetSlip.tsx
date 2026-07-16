'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { FileText, Coins, Award, Trash2, X, Check, AlertCircle } from 'lucide-react';

interface SelectionItem {
  eventId: string;
  sport: string;
  homeTeam: string;
  awayTeam: string;
  market: '1' | 'X' | '2';
  odds: number;
}

interface BetSlipProps {
  selections: SelectionItem[];
  onRemoveSelection: (eventId: string) => void;
  onClearSlip: () => void;
  token: string;
  onRefreshWallet: () => void;
}

export default function BetSlip({ selections, onRemoveSelection, onClearSlip, token, onRefreshWallet }: BetSlipProps) {
  const [stake, setStake] = useState('100');
  const [walletType, setWalletType] = useState<'main' | 'bonus'>('main');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Computes accumulated odds
  const totalOdds = selections.reduce((product, sel) => product * sel.odds, 1);
  const roundedOdds = Math.round(totalOdds * 100) / 100;

  const possibleWin = Math.round(Number(stake) * roundedOdds * 100) / 100;

  const handlePlaceBet = async () => {
    if (!token) {
      setError('Please login to place bets.');
      return;
    }
    if (selections.length === 0) {
      setError('Your bet slip is empty.');
      return;
    }
    if (!stake || Number(stake) <= 0) {
      setError('Please enter a valid stake.');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const res = await fetch('/api/bets/place', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          type: selections.length === 1 ? 'single' : 'multi',
          selections,
          amount: Number(stake),
          walletType
        })
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to place bet');
      }

      setSuccess('Bet placed successfully! Good luck 🍀');
      onClearSlip();
      onRefreshWallet();
      
      setTimeout(() => {
        setSuccess('');
      }, 3000);

    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-[#12141B] border border-gray-800 rounded-xl p-4 shadow-xl sticky top-6 text-gray-200" id="betslip-container">
      {/* Header */}
      <div className="flex justify-between items-center pb-2.5 border-b border-gray-850 mb-3.5" id="betslip-header">
        <h3 className="font-bold text-white text-xs flex items-center gap-1.5">
          <FileText className="w-3.5 h-3.5 text-yellow-500" />
          Betting Slip
          {selections.length > 0 && (
            <span className="bg-yellow-500 text-[#0A0B0F] text-[9px] font-black w-4 h-4 rounded flex items-center justify-center font-mono">
              {selections.length}
            </span>
          )}
        </h3>
        {selections.length > 0 && (
          <button
            onClick={onClearSlip}
            className="text-[10px] text-gray-500 hover:text-rose-400 font-bold uppercase tracking-wider cursor-pointer flex items-center gap-0.5"
          >
            Clear
          </button>
        )}
      </div>

      {/* Errors & Success */}
      {error && (
        <div className="p-2.5 mb-3 bg-rose-500/10 border border-rose-500/20 text-rose-400 text-[11px] rounded-lg flex items-start gap-1.5">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="p-2.5 mb-3 bg-yellow-500/10 border border-yellow-500/20 text-yellow-500 text-[11px] rounded-lg flex items-start gap-1.5 animate-bounce">
          <Check className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{success}</span>
        </div>
      )}

      {/* Empty State */}
      {selections.length === 0 ? (
        <div className="py-6 text-center text-gray-500 text-[11px] space-y-1" id="betslip-empty-state">
          <p className="font-semibold">No matches selected yet.</p>
          <p className="text-[10px] text-gray-600 leading-normal">Click on match odds (Home, Draw, Away) on the matches board to build your ticket.</p>
        </div>
      ) : (
        <div className="space-y-3.5" id="betslip-active-state">
          {/* List of legs */}
          <div className="space-y-1.5 max-h-52 overflow-y-auto scrollbar-thin pr-0.5" id="betslip-selections-list">
            {selections.map((sel) => (
              <div key={sel.eventId} className="bg-black/20 border border-gray-800/80 rounded-lg p-2.5 relative" id={`leg-${sel.eventId}`}>
                <button
                  onClick={() => onRemoveSelection(sel.eventId)}
                  className="absolute top-2 right-2 text-gray-500 hover:text-white cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
                <div className="text-[8px] text-gray-500 uppercase tracking-widest font-extrabold capitalize mb-0.5">{sel.sport}</div>
                <div className="text-[11px] font-bold text-white pr-4 leading-snug">{sel.homeTeam} vs {sel.awayTeam}</div>
                <div className="flex justify-between items-center mt-1.5 bg-[#0A0B0F] border border-gray-850/80 rounded-md p-1 px-2">
                  <span className="text-[9px] text-gray-400 font-medium">
                    Pick:{' '}
                    <span className="text-yellow-500 font-extrabold uppercase font-mono">
                      {sel.market === '1' && 'Home'}
                      {sel.market === 'X' && 'Draw'}
                      {sel.market === '2' && 'Away'}
                    </span>
                  </span>
                  <span className="text-[10px] font-bold font-mono text-white">Odds: {sel.odds}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Ticket Type */}
          <div className="flex justify-between items-center text-[11px] py-1 border-t border-gray-800/80">
            <span className="text-gray-400 font-semibold">Ticket Type:</span>
            <span className="font-extrabold text-white uppercase bg-black/40 px-1.5 py-0.5 rounded border border-gray-800 text-[9px] tracking-wide">
              {selections.length === 1 ? 'Single Bet' : `Multi-Bet (${selections.length} Legs)`}
            </span>
          </div>

          {/* Wallet Toggle */}
          <div className="flex justify-between items-center text-[11px] pb-1">
            <span className="text-gray-400 font-semibold">Bet Wallet:</span>
            <select
              className="bg-black/40 border border-gray-800 text-[11px] font-extrabold text-gray-300 rounded px-1.5 py-0.5 outline-none cursor-pointer"
              value={walletType}
              onChange={(e: any) => setWalletType(e.target.value)}
            >
              <option value="main">Main (KES)</option>
              <option value="bonus">Bonus (KES)</option>
            </select>
          </div>

          {/* Stake Input */}
          <div className="bg-black/40 border border-gray-800 rounded-lg p-2 flex items-center justify-between">
            <div>
              <span className="block text-[8px] text-gray-500 uppercase font-black tracking-wider">Stake Amount (KES)</span>
              <input
                type="number"
                className="bg-transparent text-xs font-black text-white outline-none w-28 font-mono mt-0.5"
                value={stake}
                onChange={(e) => setStake(e.target.value)}
              />
            </div>
            <Coins className="w-4 h-4 text-gray-600" />
          </div>

          {/* Odds & possible win */}
          <div className="space-y-1 pt-1.5 border-t border-gray-800">
            <div className="flex justify-between text-[11px] text-gray-400">
              <span>Total Accumulated Odds:</span>
              <span className="font-black font-mono text-white text-xs">{roundedOdds}</span>
            </div>
            <div className="flex justify-between items-center text-xs font-bold text-white">
              <span>Potential Return:</span>
              <span className="text-yellow-500 font-black font-mono text-sm flex items-center gap-0.5">
                <Award className="w-3.5 h-3.5 text-yellow-500" />
                KES {possibleWin.toLocaleString()}
              </span>
            </div>
          </div>

          {/* Submit */}
          <button
            onClick={handlePlaceBet}
            disabled={loading || selections.length === 0 || !stake}
            className="w-full bg-yellow-500 hover:bg-yellow-400 disabled:opacity-50 text-[#0A0B0F] font-black py-2 rounded-lg transition-all shadow-sm hover:shadow-[0_0_12px_rgba(245,158,11,0.25)] cursor-pointer text-center text-xs flex items-center justify-center gap-1.5"
            id="btn-place-sports-bet"
          >
            {loading ? 'Placing Bet...' : 'PLACE TICKET'}
          </button>
        </div>
      )}
    </div>
  );
}
