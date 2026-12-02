import React, { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, ArrowRight, CheckCircle2, KeyRound, Mail } from 'lucide-react';
import { Layout } from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
      navigate(from, { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Layout>
      <div className="mx-auto max-w-md px-4 py-16">
        <div className="glass-panel rounded-3xl p-8 space-y-6">
          <div>
            <h1 className="font-display text-3xl text-white">Welcome back</h1>
            <p className="text-sm text-slate-400 mt-1">
              Sign in to revisit your parallel timelines and echoes.
            </p>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-400/30 bg-rose-500/10 p-3 text-sm text-rose-200">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-xs font-medium text-slate-300 mb-1.5">
                Email address
              </label>
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl bg-[#080c1a] border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="login-password" className="block text-xs font-medium text-slate-300">
                  Password
                </label>
                <Link
                  to="/auth/forgot-password"
                  className="text-xs text-sky-300 hover:text-sky-200"
                >
                  Forgot password?
                </Link>
              </div>
              <input
                id="login-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl bg-[#080c1a] border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold bg-gradient-to-r from-violet-600 to-sky-500 text-white hover:brightness-110 transition disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Signing in…' : 'Sign In'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <p className="text-xs text-center text-slate-400">
            New to UNWRITTEN?{' '}
            <Link to="/auth/signup" className="text-violet-300 hover:text-white font-medium">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </Layout>
  );
}

export function SignupPage() {
  const { signup } = useAuth();
  const navigate = useNavigate();

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await signup(email, password, displayName);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Layout>
      <div className="mx-auto max-w-md px-4 py-16">
        <div className="glass-panel rounded-3xl p-8 space-y-6">
          <div>
            <h1 className="font-display text-3xl text-white">Create your space</h1>
            <p className="text-sm text-slate-400 mt-1">
              Your timelines, voice sessions, and reflections stay private to your account.
            </p>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-400/30 bg-rose-500/10 p-3 text-sm text-rose-200">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="signup-name" className="block text-xs font-medium text-slate-300 mb-1.5">
                How should your future selves address you?
              </label>
              <input
                id="signup-name"
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Maya"
                className="w-full rounded-xl bg-[#080c1a] border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
              />
            </div>

            <div>
              <label htmlFor="signup-email" className="block text-xs font-medium text-slate-300 mb-1.5">
                Email address
              </label>
              <input
                id="signup-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="maya@example.com"
                className="w-full rounded-xl bg-[#080c1a] border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
              />
            </div>

            <div>
              <label htmlFor="signup-password" className="block text-xs font-medium text-slate-300 mb-1.5">
                Password (8+ characters)
              </label>
              <input
                id="signup-password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="w-full rounded-xl bg-[#080c1a] border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold bg-gradient-to-r from-violet-600 to-sky-500 text-white hover:brightness-110 transition disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Creating account…' : 'Create Account'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <p className="text-xs text-center text-slate-400">
            Already have an account?{' '}
            <Link to="/auth/login" className="text-violet-300 hover:text-white font-medium">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </Layout>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [result, setResult] = useState<{
    message: string;
    emailSent: boolean;
    devResetToken?: string;
  } | null>(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setResult(null);
    setSubmitting(true);
    try {
      const data = await apiRequest<{
        message: string;
        emailSent: boolean;
        devResetToken?: string;
      }>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setResult(data);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Layout>
      <div className="mx-auto max-w-md px-4 py-16">
        <div className="glass-panel rounded-3xl p-8 space-y-6">
          <div className="flex items-center gap-3">
            <Mail className="h-6 w-6 text-sky-300" />
            <div>
              <h1 className="font-display text-3xl text-white">Recover access</h1>
              <p className="text-xs text-slate-400">Request a single-use password reset token</p>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-400/30 bg-rose-500/10 p-3 text-sm text-rose-200">
              {error}
            </div>
          )}

          {result && (
            <div className="rounded-xl border border-sky-400/30 bg-sky-500/10 p-4 text-sm text-slate-200 space-y-2">
              <p>{result.message}</p>
              {result.devResetToken && (
                <div className="pt-2 space-y-2">
                  <p className="text-xs text-amber-200 font-mono break-all bg-black/40 p-2 rounded-lg">
                    Token: {result.devResetToken}
                  </p>
                  <Link
                    to={`/auth/reset-password?token=${encodeURIComponent(result.devResetToken)}`}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-300 hover:text-white underline"
                  >
                    Continue to Reset Password
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="forgot-email" className="block text-xs font-medium text-slate-300 mb-1.5">
                Account email
              </label>
              <input
                id="forgot-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl bg-[#080c1a] border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl py-3 text-sm font-semibold bg-gradient-to-r from-violet-600 to-sky-500 text-white hover:brightness-110 transition disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Generating recovery…' : 'Send Recovery Link'}
            </button>
          </form>

          <p className="text-xs text-center text-slate-400">
            <Link to="/auth/login" className="text-sky-300 hover:text-white">
              Back to sign in
            </Link>
          </p>
        </div>
      </div>
    </Layout>
  );
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();

  const [token, setToken] = useState(params.get('token') || '');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await apiRequest('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token, newPassword }),
      });
      setDone(true);
      setTimeout(() => navigate('/auth/login'), 1500);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Layout>
      <div className="mx-auto max-w-md px-4 py-16">
        <div className="glass-panel rounded-3xl p-8 space-y-6">
          <div className="flex items-center gap-3">
            <KeyRound className="h-6 w-6 text-violet-300" />
            <div>
              <h1 className="font-display text-3xl text-white">Reset password</h1>
              <p className="text-xs text-slate-400">Choose a new password for your account</p>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-400/30 bg-rose-500/10 p-3 text-sm text-rose-200">
              {error}
            </div>
          )}

          {done ? (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-4 text-sm text-emerald-200">
              <CheckCircle2 className="h-5 w-5" />
              <span>Password updated! Redirecting to sign in…</span>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="reset-token" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Recovery token
                </label>
                <input
                  id="reset-token"
                  type="text"
                  required
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  className="w-full rounded-xl bg-[#080c1a] border border-white/15 px-3.5 py-2.5 text-sm font-mono text-white focus:outline-none focus:border-violet-400"
                />
              </div>

              <div>
                <label htmlFor="reset-new-password" className="block text-xs font-medium text-slate-300 mb-1.5">
                  New password (8+ characters)
                </label>
                <input
                  id="reset-new-password"
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full rounded-xl bg-[#080c1a] border border-white/15 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-violet-400"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl py-3 text-sm font-semibold bg-gradient-to-r from-violet-600 to-sky-500 text-white hover:brightness-110 transition disabled:opacity-60 cursor-pointer"
              >
                {submitting ? 'Updating…' : 'Update Password'}
              </button>
            </form>
          )}
        </div>
      </div>
    </Layout>
  );
}
