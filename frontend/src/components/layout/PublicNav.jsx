import React, { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Sun, Moon, Menu, X, ArrowRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';

const LINKS = [
  { to: '/', label: 'Home' },
  { to: '/features', label: 'Features' },
  { to: '/how-it-works', label: 'How It Works' },
  { to: '/about', label: 'About' },
];

export default function PublicNav() {
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [open, setOpen] = useState(false);

  return (
    <header className="fixed top-0 left-0 right-0 z-50 px-4 sm:px-6 py-4">
      <div className="max-w-7xl mx-auto glass-panel px-4 sm:px-6 py-3 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2.5">
          <span className="w-3 h-3 bg-primary animate-pulse" />
          <span className="font-display font-bold text-lg tracking-tight text-on-surface">
            OrbitOps AI
          </span>
        </Link>

        <nav className="hidden md:flex items-center gap-6">
          {LINKS.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.to === '/'}
              className={({ isActive }) =>
                `text-xs font-mono uppercase tracking-wider transition-colors ${
                  isActive ? 'text-primary font-bold' : 'text-on-surface-variant hover:text-on-surface'
                }`
              }
            >
              {l.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden md:flex items-center gap-3">
          <button
            onClick={toggleTheme}
            className="p-2 border border-outline-variant/50 text-on-surface-variant hover:text-primary"
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          {user ? (
            <Link
              to="/app/dashboard"
              className="px-4 py-2 bg-primary text-on-primary text-xs font-mono font-bold uppercase tracking-wider inline-flex items-center gap-2 hover:brightness-110"
            >
              Control Center <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="px-4 py-2 border border-outline-variant text-xs font-mono uppercase tracking-wider text-on-surface hover:border-primary"
              >
                Login
              </Link>
              <Link
                to="/register"
                className="px-4 py-2 bg-primary text-on-primary text-xs font-mono font-bold uppercase tracking-wider hover:brightness-110"
              >
                Get Started
              </Link>
            </>
          )}
        </div>

        <button
          onClick={() => setOpen((v) => !v)}
          className="md:hidden p-2 border border-outline-variant/50 text-on-surface"
          aria-label="Toggle menu"
        >
          {open ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
        </button>
      </div>

      {open && (
        <div className="md:hidden mt-2 max-w-7xl mx-auto glass-panel p-4 flex flex-col gap-3">
          {LINKS.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              onClick={() => setOpen(false)}
              className="text-xs font-mono uppercase tracking-wider text-on-surface py-1"
            >
              {l.label}
            </Link>
          ))}
          <div className="flex items-center gap-2 pt-2 border-t border-outline-variant/30">
            <button
              onClick={toggleTheme}
              className="p-2 border border-outline-variant/50 text-on-surface-variant"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            {user ? (
              <Link
                to="/app/dashboard"
                onClick={() => setOpen(false)}
                className="flex-1 text-center px-4 py-2 bg-primary text-on-primary text-xs font-mono font-bold uppercase"
              >
                Control Center
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  onClick={() => setOpen(false)}
                  className="flex-1 text-center px-3 py-2 border border-outline-variant text-xs font-mono uppercase"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  onClick={() => setOpen(false)}
                  className="flex-1 text-center px-3 py-2 bg-primary text-on-primary text-xs font-mono font-bold uppercase"
                >
                  Register
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
