'use client';

import { useState } from 'react';
import { ArrowRight, ArrowLeft, Phone, ShieldCheck, Sparkles, User as UserIcon } from 'lucide-react';
import type { User } from '@/lib/types';
import { PulseLogo } from './PulseLogo';

interface AuthScreenProps {
  onAuthenticated: (user: User) => void;
}

const COUNTRY_CODES = [
  { code: '+1', label: 'US +1' },
  { code: '+91', label: 'IN +91' },
  { code: '+44', label: 'UK +44' },
  { code: '+61', label: 'AU +61' },
  { code: '+81', label: 'JP +81' },
  { code: '+49', label: 'DE +49' },
  { code: '+971', label: 'AE +971' },
];

const COLORS = ['#10b981', '#06b6d4', '#6366f1', '#8b5cf6', '#ec4899', '#f59e0b', '#ef4444', '#64748b'];

export function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [step, setStep] = useState<'phone' | 'otp' | 'profile'>('phone');
  const [countryCode, setCountryCode] = useState('+1');
  const [phoneInput, setPhoneInput] = useState('');
  const [fullPhone, setFullPhone] = useState('');
  const [devOtp, setDevOtp] = useState('');
  const [otp, setOtp] = useState('');
  const [name, setName] = useState('');
  const [about, setAbout] = useState('Hey there! I am using PulseChat.');
  const [avatarColor, setAvatarColor] = useState(COLORS[0]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleRequestOtp(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const digits = phoneInput.replace(/\D/g, '');
    if (digits.length < 6) {
      setError('Enter at least 6 digits for your phone number.');
      return;
    }

    const composed = phoneInput.trim().startsWith('+')
      ? phoneInput.trim()
      : `${countryCode}${digits}`;

    setLoading(true);
    try {
      const res = await fetch('/api/auth/request-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: composed }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to send code');
      setFullPhone(data.phone);
      setDevOtp(data.devOtp || '123456');
      setStep('otp');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (otp.trim().length < 4) {
      setError('Enter the 6-digit verification code.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: fullPhone, code: otp.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Invalid code');

      if (data.isNewUser || !data.user.name) {
        setAvatarColor(data.user.avatar_color || COLORS[0]);
        setStep('profile');
      } else {
        onAuthenticated(data.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed');
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!name.trim()) {
      setError('Please enter your display name.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          about: about.trim(),
          avatar_color: avatarColor,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save profile');
      onAuthenticated(data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save profile');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-full items-center justify-center bg-zinc-950 p-4 text-zinc-100">
      <div className="animate-pop-in w-full max-w-sm rounded-2xl border border-zinc-800 bg-zinc-900 p-7 shadow-xl">
        <div className="mb-6 flex items-center">
          <PulseLogo size="md" forceLightText />
        </div>

        {step === 'phone' && (
          <form onSubmit={handleRequestOtp} className="space-y-4">
            <div>
              <h2 className="text-sm font-medium text-zinc-100">
                Sign in with your phone number
              </h2>
              <p className="mt-1 text-xs text-zinc-400">
                Enter any number to create or access your account.
              </p>
            </div>

            <div className="flex gap-2">
              <select
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
                className="rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-emerald-500"
              >
                {COUNTRY_CODES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
              <div className="relative flex-1">
                <Phone className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <input
                  type="tel"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  placeholder="555 010 9999"
                  autoFocus
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 py-2.5 pr-3 pl-9 text-sm text-zinc-100 placeholder:text-zinc-600 outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            {error && <p className="text-xs text-red-500">{error}</p>}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 text-sm font-medium text-white transition hover:bg-emerald-600 disabled:opacity-50"
            >
              <span>{loading ? 'Sending code...' : 'Continue'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        )}

        {step === 'otp' && (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <button
              type="button"
              onClick={() => {
                setStep('phone');
                setOtp('');
                setError('');
              }}
              className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-zinc-200"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Change {fullPhone}</span>
            </button>

            <div>
              <h2 className="flex items-center gap-1.5 text-sm font-medium">
                <ShieldCheck className="h-4 w-4 text-emerald-500" />
                <span>Verify your number</span>
              </h2>
              <p className="mt-1 text-xs text-zinc-400">
                Enter the 6-digit code sent to <span className="font-mono">{fullPhone}</span>.
              </p>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
              <span className="flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5" />
                Dev OTP: <strong className="font-mono">{devOtp || '123456'}</strong>
              </span>
              <button
                type="button"
                onClick={() => setOtp(devOtp || '123456')}
                className="rounded-md bg-emerald-500/20 px-2 py-0.5 font-medium hover:bg-emerald-500/30"
              >
                Auto-fill
              </button>
            </div>

            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
              placeholder="123456"
              autoFocus
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 py-3 text-center font-mono text-lg tracking-[0.4em] text-zinc-100 placeholder:text-zinc-600 outline-none focus:border-emerald-500"
            />

            {error && <p className="text-xs text-red-500">{error}</p>}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 text-sm font-medium text-white transition hover:bg-emerald-600 disabled:opacity-50"
            >
              <span>{loading ? 'Verifying...' : 'Verify & Sign In'}</span>
            </button>
          </form>
        )}

        {step === 'profile' && (
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div>
              <h2 className="flex items-center gap-1.5 text-sm font-medium">
                <UserIcon className="h-4 w-4 text-emerald-500" />
                <span>Set up your profile</span>
              </h2>
              <p className="mt-1 text-xs text-zinc-400">
                Choose how you appear to contacts.
              </p>
            </div>

            <div className="flex items-center gap-2">
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setAvatarColor(c)}
                  className={`h-6 w-6 rounded-full transition ${
                    avatarColor === c ? 'ring-2 ring-white ring-offset-2 ring-offset-zinc-900' : 'opacity-70 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>

            <div>
              <label className="mb-1 block text-xs text-zinc-400">Display Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                autoFocus
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-zinc-400">About</label>
              <input
                type="text"
                value={about}
                onChange={(e) => setAbout(e.target.value)}
                placeholder="Hey there! I am using PulseChat."
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 outline-none focus:border-emerald-500"
              />
            </div>

            {error && <p className="text-xs text-red-500">{error}</p>}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-emerald-500 py-2.5 text-sm font-medium text-white transition hover:bg-emerald-600 disabled:opacity-50"
            >
              {loading ? 'Saving...' : 'Start Messaging'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
