import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, Shield, UserPlus } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useLanguage } from '../hooks/useLanguage';

export function AuthPage() {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const { login, register } = useAuth();
  const { lang } = useLanguage();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register(fullName, email, password, lang === 'ta' ? 'ta' : 'en');
      }
      navigate('/dashboard');
    } catch (err: any) {
      setError(err?.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-4 py-6">
      <div className="k-card p-7">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#101D35] text-[#62D4C8] dark:bg-[#087E83] dark:text-white">
            <Shield className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-extrabold text-[#101D35] dark:text-white">
            {mode === 'login' ? 'Sign in to KAAVAL' : 'Create your account'}
          </h1>
          <p className="mt-1 text-xs text-[var(--k-text-muted)]">
            Save scan history, manage Family Guardians, and submit scam reports.
          </p>
        </div>

        <div className="mb-5 grid grid-cols-2 rounded-xl border border-[var(--k-border)] bg-[var(--k-surface-muted)] p-1">
          <button
            type="button"
            onClick={() => { setMode('login'); setError(null); }}
            className={`min-h-[40px] rounded-lg text-xs font-semibold transition ${
              mode === 'login' ? 'bg-[var(--k-surface)] text-[#087E83] shadow-sm' : 'text-[var(--k-text-muted)]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => { setMode('register'); setError(null); }}
            className={`min-h-[40px] rounded-lg text-xs font-semibold transition ${
              mode === 'register' ? 'bg-[var(--k-surface)] text-[#087E83] shadow-sm' : 'text-[var(--k-text-muted)]'
            }`}
          >
            Register
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-[#C94C50]/35 bg-[#C94C50]/10 px-3.5 py-2.5 text-xs text-[#9E2A2F] dark:text-red-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label htmlFor="auth-full-name" className="mb-1 block text-xs font-medium text-[var(--k-text)]">Full Name</label>
              <input
                id="auth-full-name"
                type="text"
                required
                minLength={2}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g., Priya Sundaram"
                className="k-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="mb-1 block text-xs font-medium text-[var(--k-text)]">Email Address</label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="k-input w-full px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="mb-1 block text-xs font-medium text-[var(--k-text)]">Password</label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={mode === 'register' ? 8 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'register' ? 'Minimum 8 characters' : 'Enter password'}
              className="k-input w-full px-3.5 py-2.5 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="k-btn-primary flex w-full items-center justify-center gap-2 text-sm disabled:opacity-60"
          >
            {mode === 'login' ? <Lock className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
            {submitting ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        <div className="k-card-muted mt-5 p-3 text-[11px] text-[var(--k-text-muted)]">
          <p className="font-semibold text-[var(--k-text)]">Local Demo Admin (evaluation only):</p>
          <p className="mt-1 font-mono text-[#087E83] dark:text-[#62D4C8]">admin@kaaval.app / KaavalAdmin!2027</p>
        </div>
      </div>
    </div>
  );
}
