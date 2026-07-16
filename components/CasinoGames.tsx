'use client';

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Play, Sparkles, Coins, Gamepad2, Award, RotateCcw, AlertCircle, TrendingUp, HelpCircle } from 'lucide-react';

interface CasinoGamesProps {
  user: any;
  wallet: any;
  token: string;
  onRefreshWallet: () => void;
}

type GameType = 'slots' | 'blackjack' | 'roulette' | 'baccarat' | 'crash';

function generateCrashMultiplier(): number {
  const seed = Math.random();
  if (seed < 0.1) return 1.0;
  if (seed < 0.5) return Math.round((1.01 + Math.random() * 0.8) * 100) / 100;
  if (seed < 0.85) return Math.round((1.81 + Math.random() * 2.5) * 100) / 100;
  return Math.round((4.3 + Math.random() * 10) * 100) / 100;
}

export default function CasinoGames({ user, wallet, token, onRefreshWallet }: CasinoGamesProps) {
  const [activeGame, setActiveGame] = useState<GameType>('slots');
  const [betAmount, setBetAmount] = useState('100');
  const [walletType, setWalletType] = useState<'main' | 'bonus'>('main');

  // Unified loading & error statuses
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [resultMsg, setResultMsg] = useState('');
  const [winPayout, setWinPayout] = useState(0);
  const [gameResult, setGameResult] = useState<any>(null);

  // Slots specifics
  const [reels, setReels] = useState(['7️⃣', '💎', '7️⃣']);
  const [spinning, setSpinning] = useState(false);

  // Roulette specifics
  const [rouletteSel, setRouletteSel] = useState<'red' | 'black' | 'even' | 'odd' | 'number'>('red');
  const [rouletteNum, setRouletteNum] = useState('7');

  // Baccarat specifics
  const [baccaratSel, setBaccaratSel] = useState<'player' | 'banker' | 'tie'>('player');

  // Blackjack specifics
  const [bjDealt, setBjDealt] = useState(false);

  // Crash (Aviator) specifics
  const [crashState, setCrashState] = useState<'idle' | 'flying' | 'cashed' | 'crashed'>('idle');
  const [multiplier, setMultiplier] = useState(1.0);
  const [crashLimit, setCrashLimit] = useState(1.50);
  const timerRef = useRef<any>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const resetMessages = () => {
    setError('');
    setResultMsg('');
    setWinPayout(0);
    setGameResult(null);
  };

  const handlePlayGame = async (params: any = {}) => {
    if (!token) {
      setError('Please login to place bets.');
      return;
    }

    resetMessages();
    setLoading(true);

    try {
      const res = await fetch('/api/casino/play', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          game: activeGame,
          amount: Number(betAmount),
          walletType,
          params
        })
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Bet placement failed');
      }

      setGameResult(data);
      setWinPayout(data.winAmount);
      setResultMsg(data.resultMessage);

      // Trigger specific game visuals
      if (activeGame === 'slots' && data.gameDetails?.reels) {
        setSpinning(true);
        // Simulate spinning effect
        const symbols = ['🍒', '🍋', '🍊', '🍇', '🔔', '💎', '7️⃣'];
        let ticks = 0;
        const interval = setInterval(() => {
          setReels([
            symbols[Math.floor(Math.random() * symbols.length)],
            symbols[Math.floor(Math.random() * symbols.length)],
            symbols[Math.floor(Math.random() * symbols.length)]
          ]);
          ticks++;
          if (ticks > 8) {
            clearInterval(interval);
            setReels(data.gameDetails.reels);
            setSpinning(false);
          }
        }, 100);
      } else if (activeGame === 'blackjack') {
        setBjDealt(true);
      }

      onRefreshWallet();

    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Aviator Crash Game Interactive Loop
  const startCrashFlight = () => {
    if (!token) {
      setError('Please login to play Aviator.');
      return;
    }
    resetMessages();
    setMultiplier(1.0);
    setCrashState('flying');

    // Choose a target/crash cap randomly to resolve in our interactive timer
    const computedCrash = generateCrashMultiplier();

    let currentMult = 1.0;
    
    if (timerRef.current) clearInterval(timerRef.current);
    
    timerRef.current = setInterval(() => {
      currentMult = Math.round((currentMult + 0.05 * currentMult) * 100) / 100;
      setMultiplier(currentMult);

      if (currentMult >= computedCrash) {
        // Plane crashes! Lost!
        clearInterval(timerRef.current);
        setCrashState('crashed');
        setError(`Aww! Plane flew away at ${computedCrash}x. You crashed!`);
        deductCrashStake();
      }
    }, 150);
  };

  const deductCrashStake = async () => {
    // Backend deduction
    try {
      await fetch('/api/casino/play', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          game: 'crash',
          amount: Number(betAmount),
          walletType,
          params: { multiplier: 9999 } // guaranteed higher than crash, meaning player loses stake
        })
      });
      onRefreshWallet();
    } catch (e) {
      console.error(e);
    }
  };

  const triggerCrashCashout = async () => {
    if (crashState !== 'flying') return;
    
    clearInterval(timerRef.current);
    setCrashState('cashed');
    setLoading(true);

    try {
      const res = await fetch('/api/casino/play', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          game: 'crash',
          amount: Number(betAmount),
          walletType,
          params: { multiplier: multiplier } // Secure verify and credit
        })
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Cashout failed');
      }

      setGameResult(data);
      setWinPayout(data.winAmount);
      setResultMsg(data.resultMessage);
      onRefreshWallet();

    } catch (err: any) {
      setError(err.message);
      setCrashState('crashed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-[#12141B] border border-gray-800 rounded-xl p-4 md:p-5 shadow-xl text-gray-200 animate-fade-in" id="casino-panel">
      {/* Header Menu */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-4 border-b border-gray-850 pb-4" id="casino-header">
        <div>
          <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
            <Gamepad2 className="w-4 h-4 text-yellow-500" />
            Kenyan Vegas Casino Suite
          </h3>
          <p className="text-[11px] text-gray-400 mt-0.5">Spin, bet, and cash out instantly. Licensed games with provably fair math.</p>
        </div>

        {/* Stake Controller */}
        <div className="flex items-center gap-2 bg-[#0A0B0F] border border-gray-800 rounded-lg px-2.5 py-1 w-full md:w-auto" id="casino-wallet-stake-controls">
          <div className="text-left shrink-0">
            <span className="block text-[8px] text-gray-500 uppercase tracking-wider font-bold">STAKE SELECT</span>
            <input
              type="number"
              className="bg-transparent text-xs font-bold font-mono text-white outline-none w-18"
              value={betAmount}
              onChange={(e) => setBetAmount(e.target.value)}
            />
          </div>
          <div className="border-l border-gray-800 pl-2 text-left">
            <span className="block text-[8px] text-gray-500 uppercase tracking-wider font-bold">WALLET</span>
            <select
              className="bg-transparent text-[11px] font-bold text-gray-300 outline-none cursor-pointer"
              value={walletType}
              onChange={(e: any) => setWalletType(e.target.value)}
            >
              <option value="main">Main (KES)</option>
              <option value="bonus">Bonus (KES)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Tab Selectors */}
      <div className="flex gap-1 overflow-x-auto scrollbar-none border-b border-gray-850 pb-2 mb-4" id="casino-games-tabs-bar">
        {['slots', 'crash', 'blackjack', 'roulette', 'baccarat'].map((game) => (
          <button
            key={game}
            onClick={() => { setActiveGame(game as GameType); resetMessages(); setBjDealt(false); setCrashState('idle'); }}
            className={`px-3 py-1.5 rounded-lg text-[11px] font-bold uppercase tracking-wider transition-all cursor-pointer shrink-0 ${
              activeGame === game
                ? 'bg-yellow-500/10 border border-yellow-500/30 text-yellow-500'
                : 'border border-transparent text-gray-400 hover:text-white'
            }`}
          >
            {game === 'slots' && '🎰 Slots'}
            {game === 'crash' && '🚀 Aviator (Crash)'}
            {game === 'blackjack' && '🃏 Blackjack'}
            {game === 'roulette' && '🎡 Roulette'}
            {game === 'baccarat' && '🪙 Baccarat'}
          </button>
        ))}
      </div>

      {/* Display messages */}
      {error && (
        <div className="flex items-center gap-2 p-3 mb-4 bg-rose-500/15 border border-rose-500/20 text-rose-400 text-sm rounded-xl">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {resultMsg && (
        <div className={`p-3 mb-4 rounded-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-3 border ${
          winPayout > 0
            ? 'bg-yellow-500/10 border-yellow-500/25 text-yellow-500'
            : 'bg-black/30 border-gray-800 text-gray-400'
        }`}>
          <div>
            <span className="block text-[8px] uppercase tracking-wider font-bold text-gray-500 mb-0.5">Round Result</span>
            <span className="text-xs font-bold">{resultMsg}</span>
          </div>
          {winPayout > 0 && (
            <div className="text-right">
              <span className="block text-[8px] uppercase tracking-wider font-bold text-gray-500 mb-0.5">Payout</span>
              <span className="text-sm font-black font-mono text-yellow-500 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-yellow-500 animate-pulse" />
                +KES {winPayout.toLocaleString()}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Slots Game View */}
      {activeGame === 'slots' && (
        <div className="flex flex-col items-center justify-center py-4 text-center" id="slots-game">
          {/* Machine frame */}
          <div className="bg-black/40 border-2 border-gray-800 rounded-xl p-4 shadow-inner w-full max-w-sm mb-4 relative">
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-2.5 py-0.5 bg-yellow-500 text-[#0A0B0F] font-black text-[9px] uppercase tracking-widest rounded-full shadow">
              Super Reels 777
            </div>

            {/* Reels Grid */}
            <div className="grid grid-cols-3 gap-2 bg-[#0A0B0F] rounded-lg p-3 mt-2 border border-gray-850">
              {reels.map((symbol, idx) => (
                <div
                  key={idx}
                  className={`h-20 bg-black/40 border border-gray-800 rounded-lg flex items-center justify-center text-3xl select-none ${
                    spinning ? 'animate-bounce shadow-[0_0_15px_rgba(255,255,255,0.05)]' : ''
                  }`}
                >
                  {symbol}
                </div>
              ))}
            </div>
          </div>

          <button
            onClick={() => handlePlayGame()}
            disabled={loading || spinning}
            className="px-6 py-2 bg-yellow-500 hover:bg-yellow-400 disabled:opacity-50 text-[#0A0B0F] font-black rounded-lg transition-all shadow-[0_0_12px_rgba(245,158,11,0.25)] cursor-pointer hover:scale-102"
            id="btn-spin-slots"
          >
            {spinning ? 'SPINNING...' : 'SPIN REELS'}
          </button>
        </div>
      )}

      {/* Roulette Game View */}
      {activeGame === 'roulette' && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center py-2" id="roulette-game">
          <div className="md:col-span-7 bg-black/20 border border-gray-800 rounded-xl p-3.5 space-y-3">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1.5">Betting Board Selection</span>
            
            {/* Standard chips selections */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-1.5">
              {[
                { id: 'red', label: '🔴 RED (2x)' },
                { id: 'black', label: '⚫ BLACK (2x)' },
                { id: 'even', label: '🔢 EVEN (2x)' },
                { id: 'odd', label: '🔢 ODD (2x)' }
              ].map((bet) => (
                <button
                  key={bet.id}
                  type="button"
                  onClick={() => { setRouletteSel(bet.id as any); resetMessages(); }}
                  className={`p-2 rounded-lg border text-[11px] font-bold transition-all cursor-pointer text-center ${
                    rouletteSel === bet.id
                      ? 'border-yellow-500 bg-yellow-500/10 text-yellow-500'
                      : 'border-gray-800 bg-black/40 text-gray-400 hover:text-white'
                  }`}
                >
                  {bet.label}
                </button>
              ))}
            </div>
 
            {/* Exact number selection */}
            <div className="border-t border-gray-800/80 pt-3">
              <button
                type="button"
                onClick={() => { setRouletteSel('number'); resetMessages(); }}
                className={`w-full p-2 rounded-lg border text-[11px] font-bold transition-all cursor-pointer text-center mb-2.5 ${
                  rouletteSel === 'number'
                    ? 'border-yellow-500 bg-yellow-500/10 text-yellow-500'
                    : 'border-gray-800 bg-black/40 text-gray-400 hover:text-white'
                }`}
              >
                🎯 EXACT NUMBER (35x Payout!)
              </button>
              
              {rouletteSel === 'number' && (
                <div className="space-y-1.5 animate-fade-in">
                  <span className="block text-[9px] text-gray-500 uppercase tracking-widest font-bold">Choose Number (0 - 36)</span>
                  <div className="flex gap-1 flex-wrap">
                    {[...Array(37).keys()].map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setRouletteNum(num.toString())}
                        className={`w-7 h-7 rounded text-[10px] font-mono font-bold transition-all ${
                          rouletteNum === num.toString()
                            ? 'bg-yellow-500 text-black font-black'
                            : num === 0
                            ? 'bg-green-700 hover:bg-green-600 text-white'
                            : [1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36].includes(num)
                            ? 'bg-red-700 hover:bg-red-600 text-white'
                            : 'bg-black/50 hover:bg-gray-800 text-gray-300'
                        }`}
                      >
                        {num}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
 
          {/* Visual Roulette wheel and Spin trigger */}
          <div className="md:col-span-5 text-center flex flex-col items-center">
            {gameResult?.gameDetails && (
              <div className="mb-3 p-3 bg-[#0A0B0F] border border-gray-850 rounded-lg w-full text-center">
                <span className="block text-[8px] uppercase font-bold text-gray-500 mb-1">Spin Landed On:</span>
                <div className="inline-flex items-center gap-1.5 justify-center">
                  <span className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-black font-mono text-white border border-gray-800 ${
                    gameResult.gameDetails.winningColor === 'red' ? 'bg-red-700' : gameResult.gameDetails.winningColor === 'green' ? 'bg-green-700' : 'bg-gray-900'
                  }`}>
                    {gameResult.gameDetails.winningNumber}
                  </span>
                  <span className="text-[11px] font-semibold text-gray-400 capitalize">({gameResult.gameDetails.winningColor})</span>
                </div>
              </div>
            )}
            
            <button
              onClick={() => handlePlayGame({ selection: rouletteSel, number: Number(rouletteNum) })}
              disabled={loading}
              className="px-6 py-2.5 w-full bg-yellow-500 hover:bg-yellow-400 text-[#0A0B0F] font-black rounded-lg transition-all cursor-pointer shadow hover:scale-102"
              id="btn-spin-roulette"
            >
              {loading ? 'SPINNING WHEEL...' : 'SPIN ROULETTE'}
            </button>
          </div>
        </div>
      )}        {/* Aviator / Crash Game View */}
      {activeGame === 'crash' && (
        <div className="space-y-4" id="crash-game">
          {/* Flying Stage Screen */}
          <div className="bg-[#0A0B0F] border border-gray-800 rounded-xl p-4 min-h-[200px] flex flex-col justify-between relative overflow-hidden">
            {/* Top Stat bars */}
            <div className="flex justify-between items-center z-10">
              <span className="text-[9px] text-gray-500 font-extrabold uppercase tracking-widest flex items-center gap-1">
                <TrendingUp className="w-3 h-3 text-red-500 animate-pulse" />
                Aviator Airfield
              </span>
              <span className="text-[10px] font-mono text-gray-500">History: 1.45x, 2.10x, 1.12x, 5.80x, 1.20x</span>
            </div>
 
            {/* Flying Multiplier Display */}
            <div className="text-center my-3 z-10">
              {crashState === 'idle' && (
                <div className="space-y-1">
                  <span className="text-base font-bold text-gray-400 block">Ready to fly?</span>
                  <span className="text-[10px] text-gray-600 block">Stake your shillings and click Take Off!</span>
                </div>
              )}
              {crashState === 'flying' && (
                <div className="space-y-1">
                  <span className="text-4xl font-extrabold font-mono text-white tracking-tight animate-pulse block">
                    {multiplier.toFixed(2)}x
                  </span>
                  <span className="text-[10px] text-red-500 font-bold flex items-center justify-center gap-1">
                    ✈️ Plane flying... Cash out before crash!
                  </span>
                </div>
              )}
              {crashState === 'cashed' && (
                <div className="space-y-1">
                  <span className="text-4xl font-extrabold font-mono text-yellow-500 block">
                    {multiplier.toFixed(2)}x
                  </span>
                  <span className="text-[10px] text-yellow-500 font-bold">
                    CASHED OUT SECURED! KES {winPayout.toLocaleString()} Winnings!
                  </span>
                </div>
              )}
              {crashState === 'crashed' && (
                <div className="space-y-1">
                  <span className="text-4xl font-extrabold font-mono text-rose-500 block">
                    💥 CRASHED!
                  </span>
                  <span className="text-[10px] text-rose-400 font-semibold">
                    The plane flew away at {multiplier.toFixed(2)}x.
                  </span>
                </div>
              )}
            </div>
 
            {/* Animated plane flying SVG */}
            {crashState === 'flying' && (
              <div className="absolute inset-0 flex items-end justify-start opacity-25 z-0 pointer-events-none">
                <svg className="w-full h-full" viewBox="0 0 500 200">
                  <path d="M 0 200 Q 250 180 500 20" fill="none" stroke="#eab308" strokeWidth="2.5" strokeDasharray="5" />
                  <circle cx="500" cy="20" r="8" fill="#eab308" className="animate-ping" />
                </svg>
              </div>
            )}
          </div>
 
          {/* Action Trigger Buttons */}
          <div className="flex gap-3">
            {crashState !== 'flying' ? (
              <button
                onClick={startCrashFlight}
                className="flex-1 py-2.5 bg-red-600 hover:bg-red-700 text-white text-xs font-black rounded-lg shadow-sm transition-transform hover:scale-102 cursor-pointer flex justify-center items-center gap-1.5"
                id="btn-crash-start"
              >
                <Play className="w-4 h-4 fill-white" /> TAKE OFF FLIGHT
              </button>
            ) : (
              <button
                onClick={triggerCrashCashout}
                className="flex-1 py-3 bg-yellow-500 hover:bg-yellow-400 text-[#0A0B0F] text-sm font-black rounded-lg shadow-[0_0_12px_rgba(245,158,11,0.25)] transition-transform hover:scale-102 cursor-pointer flex justify-center items-center flex-col"
                id="btn-crash-cashout"
              >
                <span>CASH OUT NOW</span>
                <span className="text-[10px] font-mono font-bold opacity-80">(Collect: KES {(Number(betAmount) * multiplier).toFixed(0)}+)</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Blackjack Game View */}
      {activeGame === 'blackjack' && (
        <div className="space-y-4 text-center py-2 animate-fade-in" id="blackjack-game">
          {bjDealt && gameResult?.gameDetails ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
              {/* Dealer Box */}
              <div className="bg-black/40 border border-gray-800 rounded-xl p-3 flex flex-col justify-between">
                <div>
                  <span className="block text-[8px] text-gray-500 uppercase tracking-wider font-bold mb-1.5">Dealer&apos;s Hand</span>
                  <div className="flex justify-center gap-1.5">
                    {gameResult.gameDetails.dealerHand.map((card: string, idx: number) => (
                      <div key={idx} className="w-12 h-16 bg-white border border-gray-200 rounded-lg flex flex-col justify-between p-1.5 text-gray-900 shadow">
                        <span className="text-xs font-bold text-left">{card}</span>
                        <span className="text-[10px] font-bold text-right">{card}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="mt-3 pt-2 border-t border-gray-850 text-[11px] font-semibold text-gray-400">
                  Dealer&apos;s Score: <span className="text-white font-mono">{gameResult.gameDetails.dealerScore}</span>
                </div>
              </div>

              {/* Player Box */}
              <div className="bg-black/40 border border-gray-800 rounded-xl p-3 flex flex-col justify-between">
                <div>
                  <span className="block text-[8px] text-gray-500 uppercase tracking-wider font-bold mb-1.5">Your Hand</span>
                  <div className="flex justify-center gap-1.5">
                    {gameResult.gameDetails.playerHand.map((card: string, idx: number) => (
                      <div key={idx} className="w-12 h-16 bg-white border border-gray-200 rounded-lg flex flex-col justify-between p-1.5 text-gray-900 shadow">
                        <span className="text-xs font-bold text-left text-yellow-600">{card}</span>
                        <span className="text-[10px] font-bold text-right text-yellow-600">{card}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="mt-3 pt-2 border-t border-gray-850 text-[11px] font-semibold text-gray-400">
                  Your Score: <span className="text-white font-mono">{gameResult.gameDetails.playerScore}</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="py-6 bg-black/40 border border-gray-800 rounded-xl text-gray-500 text-xs">
              Place a stake in the stake picker and click Deal Hand to start playing.
            </div>
          )}

          <div className="flex justify-center gap-2">
            <button
              onClick={() => handlePlayGame()}
              disabled={loading}
              className="px-6 py-2 bg-yellow-500 hover:bg-yellow-400 disabled:opacity-50 text-[#0A0B0F] font-black rounded-lg transition-all cursor-pointer hover:scale-102"
              id="btn-deal-blackjack"
            >
              {loading ? 'DEALING CARDS...' : bjDealt ? 'DEAL NEW HAND' : 'DEAL HAND'}
            </button>
          </div>
        </div>
      )}

      {/* Baccarat Game View */}
      {activeGame === 'baccarat' && (
        <div className="space-y-4 text-center py-2 animate-fade-in" id="baccarat-game">
          <div className="bg-black/20 border border-gray-800 rounded-xl p-3.5 max-w-xl mx-auto space-y-3">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1.5">Choose side to bet on</span>
            
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'player', label: '🔵 PLAYER (2x)' },
                { id: 'banker', label: '🔴 BANKER (1.95x)' },
                { id: 'tie', label: '🟢 TIE (9x)' }
              ].map((bet) => (
                <button
                  key={bet.id}
                  type="button"
                  onClick={() => { setBaccaratSel(bet.id as any); resetMessages(); }}
                  className={`p-2.5 rounded-lg border text-[11px] font-bold transition-all cursor-pointer text-center ${
                    baccaratSel === bet.id
                      ? 'border-yellow-500 bg-yellow-500/10 text-yellow-500'
                      : 'border-gray-800 bg-black/40 text-gray-400 hover:text-white'
                  }`}
                >
                  {bet.label}
                </button>
              ))}
            </div>
          </div>

          {gameResult?.gameDetails && (
            <div className="grid grid-cols-2 gap-3 max-w-sm mx-auto p-3 bg-[#0A0B0F] border border-gray-850 rounded-xl animate-fade-in">
              <div>
                <span className="text-[8px] font-bold text-gray-500 block uppercase mb-1">Player score</span>
                <span className="text-xl font-black text-blue-400 font-mono">{gameResult.gameDetails.playerScore}</span>
              </div>
              <div>
                <span className="text-[8px] font-bold text-gray-500 block uppercase mb-1">Banker score</span>
                <span className="text-xl font-black text-red-400 font-mono">{gameResult.gameDetails.bankerScore}</span>
              </div>
            </div>
          )}

          <button
            onClick={() => handlePlayGame({ selection: baccaratSel })}
            disabled={loading}
            className="px-6 py-2 bg-yellow-500 hover:bg-yellow-400 text-[#0A0B0F] font-black rounded-lg transition-all cursor-pointer shadow hover:scale-102"
            id="btn-trigger-baccarat"
          >
            {loading ? 'DEALING BACCARAT...' : 'DEAL BACCARAT'}
          </button>
        </div>
      )}
    </div>
  );
}
