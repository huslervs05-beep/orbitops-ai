import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Eye, EyeOff, ArrowRight, AlertTriangle, Sparkles } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import PublicNav from '../../components/layout/PublicNav';

export default function LoginPage() {
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const from = location.state?.from?.pathname || '/app/dashboard';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }
    setLoading(true);
    try {
      await login(email.trim(), password);
      showToast('Signed in to OrbitOps Control Center', 'success');
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = () => {
    setEmail('elena@orbitops.ai');
    setPassword('OrbitOps!2026');
    setError('');
  };

  return (
    <div className="min-h-screen bg-surface text-on-surface cyber-grid flex flex-col">
      <PublicNav />
      <div className="flex-1 flex items-center justify-center px-6 pt-28 pb-12">
        <div className="w-full max-w-4xl grid md:grid-cols-2 bg-surface-container border border-outline-variant/60">
          <div className="p-8 sm:p-10 bg-surface-low border-b md:border-b-0 md:border-r border-outline-variant/40 flex flex-col justify-between space-y-6">
            <div className="space-y-3">
              <span className="text-[11px] font-mono text-primary uppercase tracking-widest font-bold">
                MODULE 01 · AUTHENTICATION
              </span>
              <h1 className="font-display text-3xl font-bold text-on-surface">
                Access OrbitOps Control Center
              </h1>
              <p className="text-xs font-mono text-on-surface-variant leading-relaxed">
                Sign in with your operator credentials to manage leads, AI follow-ups, support queries,
                human approvals, and live PostgreSQL reports.
              </p>
            </div>

            <div className="p-4 bg-surface-high/70 border border-primary/30 space-y-2">
              <div className="flex items-center gap-2 text-[11px] font-mono text-primary font-bold uppercase">
                <Sparkles className="w-3.5 h-3.5" /> Seeded Demo Operator
              </div>
              <div className="text-[11px] font-mono text-on-surface-variant">
                Email: <span className="text-on-surface">elena@orbitops.ai</span>
                <br />
                Password: <span className="text-on-surface">OrbitOps!2026</span>
              </div>
              <button
                type="button"
                onClick={fillDemo}
                className="mt-1 px-3 py-1.5 border border-primary/50 text-primary text-[11px] font-mono uppercase hover:bg-primary/10"
              >
                Fill Demo Credentials
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="p-8 sm:p-10 space-y-5">
            <div>
              <h2 className="font-display text-2xl font-bold">Operator Sign In</h2>
              <p className="text-xs font-mono text-outline mt-1">JWT encrypted session authentication</p>
            </div>

            {error && (
              <div className="flex items-start gap-2 p-3 bg-error/10 border border-error/40 text-error text-xs font-mono">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="login-email" className="block text-[11px] font-mono uppercase text-outline">
                Operator Email
              </label>
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="w-full px-3.5 py-2.5 bg-surface-low border border-outline-variant focus:border-primary outline-none text-sm font-mono text-on-surface"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="login-password" className="block text-[11px] font-mono uppercase text-outline">
                Password
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPw ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 pr-10 bg-surface-low border border-outline-variant focus:border-primary outline-none text-sm font-mono text-on-surface"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-outline hover:text-on-surface"
                  aria-label="Toggle password visibility"
                >
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-primary text-on-primary text-xs font-mono font-bold uppercase tracking-wider flex items-center justify-center gap-2 hover:brightness-110 disabled:opacity-50"
            >
              {loading ? 'Authenticating...' : 'Sign In'} <ArrowRight className="w-4 h-4" />
            </button>

            <div className="text-xs font-mono text-outline text-center pt-2">
              Need a new workspace?{' '}
              <Link to="/register" className="text-primary hover:underline">
                Register here
              </Link>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
