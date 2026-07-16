'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Phone, Mail, Lock, User, X, AlertCircle, CheckCircle, ArrowRight } from 'lucide-react';

interface AuthModalsProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (user: any, token: string) => void;
  initialMode?: 'login' | 'register' | 'forgot' | 'verify';
}

export default function AuthModals({ isOpen, onClose, onSuccess, initialMode = 'login' }: AuthModalsProps) {
  const [mode, setMode] = useState<'login' | 'register' | 'forgot' | 'verify'>(initialMode);
  
  // Form fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [otpCode, setOtpCode] = useState('');

  // Flows
  const [registeredUserId, setRegisteredUserId] = useState('');
  const [simulatedOtp, setSimulatedOtp] = useState('');
  const [simulatedTempPass, setSimulatedTempPass] = useState('');
  
  // Statuses
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  if (!isOpen) return null;

  const resetState = () => {
    setError('');
    setSuccessMsg('');
    setName('');
    setEmail('');
    setPhone('');
    setPassword('');
    setReferralCode('');
    setOtpCode('');
    setSimulatedOtp('');
    setSimulatedTempPass('');
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, phone, password, referralCode })
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Registration failed');
      }

      setRegisteredUserId(data.userId);
      setSimulatedOtp(data.otpCode); // Show OTP so user can test easily!
      setMode('verify');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: registeredUserId, otpCode })
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Verification failed');
      }

      setSuccessMsg('Account verified! Welcome Bonus of KES 150 credited.');
      localStorage.setItem('token', data.token);
      
      setTimeout(() => {
        onSuccess(data.user, data.token);
        onClose();
        resetState();
      }, 1500);

    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ loginId: email || phone, password })
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Login failed');
      }

      localStorage.setItem('token', data.token);
      onSuccess(data.user, data.token);
      onClose();
      resetState();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ loginId: email || phone })
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Reset failed');
      }

      setSimulatedTempPass(data.tempPassword);
      setSuccessMsg(`Simulated Reset: Use temporary password below to sign in!`);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm" id="auth-modal-container">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="relative w-full max-w-sm bg-[#12141B] border border-gray-800 rounded-xl p-5 shadow-2xl text-gray-200"
        id="auth-modal-card"
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1 bg-[#0A0B0F] border border-gray-850 hover:border-yellow-500/30 text-gray-400 hover:text-yellow-500 rounded transition-colors cursor-pointer"
          id="btn-close-auth-modal"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Modal Header */}
        <div className="mb-4 text-center">
          <h2 className="text-base font-black uppercase tracking-tight text-white mb-0.5" id="auth-modal-title">
            {mode === 'login' && 'Sign In to BetKenya'}
            {mode === 'register' && 'Create BetKenya Account'}
            {mode === 'forgot' && 'Reset Password'}
            {mode === 'verify' && 'Phone Verification'}
          </h2>
          <p className="text-[10px] text-gray-400" id="auth-modal-subtitle">
            {mode === 'login' && 'Enter your credentials to start winning'}
            {mode === 'register' && 'Join the premier Kenyan sports & casino arena'}
            {mode === 'forgot' && 'Provide your phone or email to get a temporary credential'}
            {mode === 'verify' && 'We have sent an OTP code to your registered mobile'}
          </p>
        </div>

        {/* Alerts */}
        {error && (
          <div className="flex items-center gap-2 p-2 mb-3 bg-rose-500/10 border border-rose-500/20 text-rose-400 text-[11px] rounded" id="auth-error-alert">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="flex flex-col gap-1 p-2 mb-3 bg-yellow-500/10 border border-yellow-500/20 text-yellow-500 text-[11px] rounded" id="auth-success-alert">
            <div className="flex items-center gap-1.5">
              <CheckCircle className="w-3.5 h-3.5 shrink-0" />
              <span className="font-bold">{successMsg}</span>
            </div>
            {simulatedTempPass && (
              <div className="mt-1.5 p-1.5 bg-black rounded font-mono text-center text-white border border-gray-800 select-all cursor-pointer">
                Password: <span className="text-yellow-500 font-bold">{simulatedTempPass}</span>
              </div>
            )}
          </div>
        )}

        {/* Forms */}
        {mode === 'login' && (
          <form onSubmit={handleLogin} className="space-y-3" id="login-form">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1">Email or M-Pesa Phone</label>
              <div className="relative">
                <User className="absolute left-3 top-2.5 w-3.5 h-3.5 text-gray-500" />
                <input
                  type="text"
                  placeholder="e.g. 0712345678 or user@email.com"
                  className="w-full bg-[#0A0B0F] border border-gray-800 focus:border-yellow-500 rounded-lg py-1.5 pl-9 pr-3.5 text-xs text-white placeholder-gray-600 outline-none transition-colors"
                  value={email}
                  onChange={(e) => { setEmail(e.target.value); setPhone(e.target.value); }}
                  required
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-400">Password</label>
                <button
                  type="button"
                  onClick={() => { setMode('forgot'); setError(''); setSuccessMsg(''); }}
                  className="text-[10px] text-yellow-500 font-bold hover:underline"
                >
                  Forgot Password?
                </button>
              </div>
              <div className="relative">
                <Lock className="absolute left-3 top-2.5 w-3.5 h-3.5 text-gray-500" />
                <input
                  type="password"
                  placeholder="••••••••"
                  className="w-full bg-[#0A0B0F] border border-gray-800 focus:border-yellow-500 rounded-lg py-1.5 pl-9 pr-3.5 text-xs text-white placeholder-gray-600 outline-none transition-colors"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-yellow-500 hover:bg-yellow-400 text-black font-black py-2 px-4 rounded-lg transition-all cursor-pointer flex justify-center items-center gap-1 shadow hover:scale-101 disabled:opacity-50 text-xs"
              id="btn-submit-login"
            >
              {loading ? 'Signing In...' : 'Sign In'}
              {!loading && <ArrowRight className="w-3.5 h-3.5" />}
            </button>

            <div className="text-center mt-3">
              <p className="text-[11px] text-gray-400">
                Don&apos;t have an account?{' '}
                <button
                  type="button"
                  onClick={() => { setMode('register'); setError(''); setSuccessMsg(''); }}
                  className="text-yellow-500 font-bold hover:underline"
                >
                  Register Now
                </button>
              </p>
            </div>
          </form>
        )}

        {mode === 'register' && (
          <form onSubmit={handleRegister} className="space-y-3" id="register-form">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1">Full Name</label>
              <div className="relative">
                <User className="absolute left-3 top-2.5 w-3.5 h-3.5 text-gray-500" />
                <input
                  type="text"
                  placeholder="e.g. Abdallah Juma"
                  className="w-full bg-[#0A0B0F] border border-gray-800 focus:border-yellow-500 rounded-lg py-1.5 pl-9 pr-3.5 text-xs text-white placeholder-gray-600 outline-none transition-colors"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1">Email Address</label>
              <div className="relative">
                <Mail className="absolute left-3 top-2.5 w-3.5 h-3.5 text-gray-500" />
                <input
                  type="email"
                  placeholder="e.g. abdallah@gmail.com"
                  className="w-full bg-[#0A0B0F] border border-gray-800 focus:border-yellow-500 rounded-lg py-1.5 pl-9 pr-3.5 text-xs text-white placeholder-gray-600 outline-none transition-colors"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1">M-Pesa Phone Number</label>
              <div className="relative">
                <Phone className="absolute left-3 top-2.5 w-3.5 h-3.5 text-gray-500" />
                <input
                  type="tel"
                  placeholder="e.g. 0712345678"
                  className="w-full bg-[#0A0B0F] border border-gray-800 focus:border-yellow-500 rounded-lg py-1.5 pl-9 pr-3.5 text-xs text-white placeholder-gray-600 outline-none transition-colors"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1">Secure Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-2.5 w-3.5 h-3.5 text-gray-500" />
                <input
                  type="password"
                  placeholder="Min 6 characters"
                  className="w-full bg-[#0A0B0F] border border-gray-800 focus:border-yellow-500 rounded-lg py-1.5 pl-9 pr-3.5 text-xs text-white placeholder-gray-600 outline-none transition-colors"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1">Referral Code (Optional)</label>
              <div className="relative">
                <Phone className="absolute left-3 top-2.5 w-3.5 h-3.5 text-gray-500" />
                <input
                  type="text"
                  placeholder="Friend's User ID or Phone"
                  className="w-full bg-[#0A0B0F] border border-gray-800 focus:border-yellow-500 rounded-lg py-1.5 pl-9 pr-3.5 text-xs text-white placeholder-gray-600 outline-none transition-colors font-mono"
                  value={referralCode}
                  onChange={(e) => setReferralCode(e.target.value)}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-yellow-500 hover:bg-yellow-400 text-black font-black py-2 px-4 rounded-lg transition-all cursor-pointer flex justify-center items-center gap-1 disabled:opacity-50 text-xs shadow"
              id="btn-submit-register"
            >
              {loading ? 'Creating Account...' : 'Register'}
              {!loading && <ArrowRight className="w-3.5 h-3.5" />}
            </button>

            <div className="text-center mt-3">
              <p className="text-[11px] text-gray-400">
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => { setMode('login'); setError(''); setSuccessMsg(''); }}
                  className="text-yellow-500 font-bold hover:underline"
                >
                  Sign In
                </button>
              </p>
            </div>
          </form>
        )}

        {mode === 'forgot' && (
          <form onSubmit={handleForgotPassword} className="space-y-3" id="forgot-form">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1">Email or Phone</label>
              <div className="relative">
                <User className="absolute left-3 top-2.5 w-3.5 h-3.5 text-gray-500" />
                <input
                  type="text"
                  placeholder="e.g. 0712345678 or user@email.com"
                  className="w-full bg-[#0A0B0F] border border-gray-800 focus:border-yellow-500 rounded-lg py-1.5 pl-9 pr-3.5 text-xs text-white placeholder-gray-600 outline-none transition-colors"
                  value={email}
                  onChange={(e) => { setEmail(e.target.value); setPhone(e.target.value); }}
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-yellow-500 hover:bg-yellow-400 text-black font-black py-2 px-4 rounded-lg transition-all cursor-pointer flex justify-center items-center gap-1 disabled:opacity-50 text-xs shadow"
              id="btn-submit-forgot"
            >
              {loading ? 'Requesting Reset...' : 'Simulate Password Reset'}
            </button>

            <div className="text-center mt-3">
              <button
                type="button"
                onClick={() => { setMode('login'); setError(''); setSuccessMsg(''); }}
                className="text-[11px] text-yellow-500 font-bold hover:underline"
              >
                Back to Login
              </button>
            </div>
          </form>
        )}

        {mode === 'verify' && (
          <form onSubmit={handleVerifyOtp} className="space-y-3" id="verify-form">
            {simulatedOtp && (
              <div className="p-2.5 bg-yellow-500/10 border border-yellow-500/20 text-yellow-500 text-xs rounded-lg flex flex-col items-center justify-center gap-0.5 mb-2">
                <span className="font-bold text-gray-300">Simulated SMS Delivery Code:</span>
                <span className="text-base font-black font-mono tracking-widest text-yellow-500 select-all cursor-pointer">{simulatedOtp}</span>
                <span className="text-[9px] text-gray-500">(Click to copy code for instant validation)</span>
              </div>
            )}

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1">Enter 6-Digit OTP</label>
              <div className="relative">
                <Lock className="absolute left-3 top-2.5 w-3.5 h-3.5 text-gray-500" />
                <input
                  type="text"
                  placeholder="e.g. 123456"
                  maxLength={6}
                  className="w-full bg-[#0A0B0F] border border-gray-800 focus:border-yellow-500 rounded-lg py-1.5 pl-9 pr-3.5 text-center text-base font-mono tracking-widest text-white outline-none transition-colors"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-yellow-500 hover:bg-yellow-400 text-black font-black py-2 px-4 rounded-lg transition-all cursor-pointer flex justify-center items-center gap-1 disabled:opacity-50 text-xs shadow"
              id="btn-submit-verify"
            >
              {loading ? 'Verifying...' : 'Verify Phone & Claim KES 150'}
            </button>

            <div className="text-center mt-3">
              <p className="text-[10px] text-gray-500 leading-normal">
                By verifying, you claim your free welcome bonus of KES 150 automatically credited to your bonus wallet.
              </p>
            </div>
          </form>
        )}
      </motion.div>
    </div>
  );
}
