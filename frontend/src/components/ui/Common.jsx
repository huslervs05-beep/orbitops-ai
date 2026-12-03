import React from 'react';
import { Sparkles, AlertCircle, Cpu } from 'lucide-react';

export function StatusBadge({ value }) {
  const v = String(value || '').toUpperCase();
  const map = {
    NEW: 'bg-primary/10 text-primary border-primary/30',
    CONTACTED: 'bg-secondary/10 text-secondary border-secondary/30',
    INTERESTED: 'bg-tertiary/10 text-tertiary border-tertiary/30',
    QUALIFIED: 'bg-secondary/15 text-secondary border-secondary/40',
    CONVERTED: 'bg-success/10 text-success border-success/30',
    LOST: 'bg-error/10 text-error border-error/30',
    HIGH: 'bg-error/10 text-error border-error/30',
    MEDIUM: 'bg-tertiary/10 text-tertiary border-tertiary/30',
    LOW: 'bg-outline/10 text-on-surface-variant border-outline-variant/40',
    PENDING: 'bg-tertiary/10 text-tertiary border-tertiary/30',
    APPROVED: 'bg-success/10 text-success border-success/30',
    REJECTED: 'bg-error/10 text-error border-error/30',
    COMPLETED: 'bg-success/10 text-success border-success/30',
    RESOLVED: 'bg-success/10 text-success border-success/30',
    IN_PROGRESS: 'bg-secondary/10 text-secondary border-secondary/30',
    ASSIGNED: 'bg-primary/10 text-primary border-primary/30',
    WAITING: 'bg-tertiary/10 text-tertiary border-tertiary/30',
  };
  const cls = map[v] || 'bg-surface-high text-on-surface-variant border-outline-variant/40';
  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[10px] font-mono font-bold uppercase tracking-wider border ${cls}`}>
      <span className="w-1.5 h-1.5 bg-current" />
      {v.replace(/_/g, ' ')}
    </span>
  );
}

export function AiModeBanner({ isFallback, modelUsed, notice }) {
  if (!modelUsed && !notice) return null;
  if (isFallback) {
    return (
      <div className="flex items-start gap-2.5 px-3.5 py-2.5 bg-tertiary/10 border border-tertiary/30 text-xs font-mono text-tertiary">
        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
        <div>
          <span className="font-bold uppercase tracking-wider">Demo Fallback Mode</span>
          <span className="text-on-surface-variant ml-2">
            {notice || 'GEMINI_API_KEY not configured. Displaying deterministic heuristic analysis (not live Gemini AI).'}
          </span>
        </div>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-2 px-3 py-1.5 bg-primary/10 border border-primary/30 text-[11px] font-mono text-primary">
      <Sparkles className="w-3.5 h-3.5" />
      <span>LIVE GEMINI AI · {modelUsed}</span>
    </div>
  );
}

export function EmptyState({ icon: Icon = Cpu, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6 bg-surface-container border border-outline-variant/40">
      <div className="w-10 h-10 flex items-center justify-center bg-surface-high border border-outline-variant/50 text-primary mb-3">
        <Icon className="w-5 h-5" />
      </div>
      <h3 className="font-display text-base font-bold text-on-surface">{title}</h3>
      {description && <p className="text-xs font-mono text-outline mt-1 max-w-md">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function LoadingSkeleton({ rows = 4 }) {
  return (
    <div className="space-y-3 animate-pulse">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-14 bg-surface-container border border-outline-variant/30" />
      ))}
    </div>
  );
}

export function ConfirmDialog({ open, title, message, confirmLabel = 'Confirm', danger = false, onCancel, onConfirm, loading }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-md bg-surface-container border border-outline-variant/60 p-6 space-y-4">
        <h3 className="font-display text-lg font-bold text-on-surface">{title}</h3>
        <p className="text-sm text-on-surface-variant">{message}</p>
        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-xs font-mono uppercase border border-outline-variant text-on-surface hover:bg-surface-high"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className={`px-4 py-2 text-xs font-mono font-bold uppercase ${
              danger ? 'bg-error text-surface' : 'bg-primary text-on-primary'
            } hover:brightness-110 disabled:opacity-50`}
          >
            {loading ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
