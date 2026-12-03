import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ArrowRight, AlertTriangle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import PublicNav from '../../components/layout/PublicNav';

export default function RegisterPage() {
  const { register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({ name: '', companyName: '', email: '', password: '' });
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password.length < 8 || !/[A-Za-z]/.test(form.password) || !/[0-9]/.test(form.password)) {
      setError('Password must be at least 8 characters and include both a letter and a number.');
      return;
    }
    setLoading(true);
    try {
      await register(form);
      showToast('Operator account created!', 'success');
      navigate('/app/dashboard', { replace: true });
    } catch (err) {
      setError(err.message || 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface text-on-surface cyber-grid flex flex-col">
      <PublicNav />
      <div className="flex-1 flex items-center justify-center px-6 pt-28 pb-12">
        <form
          onSubmit={handleSubmit}
          className="w-full max-w-md bg-surface-container border border-outline-variant/60 p-8 sm:p-10 space-y-5"
        >
          <div>
            <span className="text-[11px] font-mono text-primary uppercase tracking-widest font-bold">
              CREATE WORKSPACE
            </span>
            <h1 className="font-display text-2xl font-bold mt-1">Register Operator Account</h1>
            <p className="text-xs font-mono text-outline mt-1">
              Full PostgreSQL persistence across all 9 OrbitOps modules.
            </p>
          </div>

          {error && (
            <div className="flex items-start gap-2 p-3 bg-error/10 border border-error/40 text-error text-xs font-mono">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-[11px] font-mono uppercase text-outline">Full Name</label>
            <input
              type="text"
              required
              minLength={2}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Alex Rivera"
              className="w-full px-3.5 py-2.5 bg-surface-low border border-outline-variant focus:border-primary outline-none text-sm font-mono text-on-surface"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-mono uppercase text-outline">Company / Team Name</label>
            <input
              type="text"
              value={form.companyName}
              onChange={(e) => setForm({ ...form, companyName: e.target.value })}
              placeholder="Acme Orbital Labs"
              className="w-full px-3.5 py-2.5 bg-surface-low border border-outline-variant focus:border-primary outline-none text-sm font-mono text-on-surface"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-mono uppercase text-outline">Work Email</label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="alex@company.com"
              className="w-full px-3.5 py-2.5 bg-surface-low border border-outline-variant focus:border-primary outline-none text-sm font-mono text-on-surface"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-mono uppercase text-outline">
              Password (8+ chars, letter + number)
            </label>
            <div className="relative">
              <input
                type={showPw ? 'text' : 'password'}
                required
                minLength={8}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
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
            {loading ? 'Creating Workspace...' : 'Create Account'} <ArrowRight className="w-4 h-4" />
          </button>

          <div className="text-xs font-mono text-outline text-center pt-1">
            Already have an account?{' '}
            <Link to="/login" className="text-primary hover:underline">
              Sign in
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}
