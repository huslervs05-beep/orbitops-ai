import React, { useEffect, useState, useCallback } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  Plus,
  Clock,
  CheckCircle2,
  CalendarClock,
  Sparkles,
  Trash2,
  Search,
  X,
} from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { AiModeBanner, ConfirmDialog, EmptyState, LoadingSkeleton, StatusBadge } from '../../components/ui/Common';

const BUCKETS = [
  { key: 'all', label: 'All' },
  { key: 'overdue', label: 'Overdue' },
  { key: 'today', label: 'Today' },
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'completed', label: 'Completed' },
];

export default function FollowUpsPage() {
  const { showToast } = useToast();
  const outletCtx = useOutletContext() || {};
  const [followUps, setFollowUps] = useState([]);
  const [counts, setCounts] = useState({ all: 0, overdue: 0, today: 0, upcoming: 0, completed: 0 });
  const [leads, setLeads] = useState([]);
  const [bucket, setBucket] = useState('all');
  const [priority, setPriority] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    leadId: '',
    title: '',
    dueDate: new Date(Date.now() + 3600 * 1000 * 4).toISOString().slice(0, 16),
    channel: 'Email',
    priority: 'MEDIUM',
  });

  const [reschedTarget, setReschedTarget] = useState(null);
  const [reschedDate, setReschedDate] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [aiPreview, setAiPreview] = useState(null);
  const [draftingId, setDraftingId] = useState(null);

  const loadData = useCallback(async () => {
    try {
      const qs = new URLSearchParams({ bucket, priority, search });
      const [fuRes, leadsRes] = await Promise.all([
        api.get(`/followups?${qs}`),
        api.get('/leads?limit=100'),
      ]);
      setFollowUps(fuRes.followUps || []);
      setCounts(fuRes.counts || {});
      const list = leadsRes.leads || [];
      setLeads(list);
      setForm((prev) => ({ ...prev, leadId: prev.leadId || list[0]?.id || '' }));
    } catch (err) {
      showToast(err.message || 'Failed to load follow-ups', 'error');
    } finally {
      setLoading(false);
    }
  }, [bucket, priority, search, showToast]);

  useEffect(() => {
    const t = setTimeout(loadData, 180);
    return () => clearTimeout(t);
  }, [loadData]);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await api.post('/followups', {
        ...form,
        dueDate: new Date(form.dueDate).toISOString(),
      });
      showToast('Follow-up task created', 'success');
      setCreateOpen(false);
      setForm((f) => ({ ...f, title: '' }));
      await loadData();
      outletCtx.refreshCounts?.();
    } catch (err) {
      showToast(err.message || 'Failed to create follow-up', 'error');
    }
  };

  const toggleComplete = async (fu) => {
    const nextStatus = fu.status === 'COMPLETED' ? 'PENDING' : 'COMPLETED';
    try {
      await api.put(`/followups/${fu.id}`, { status: nextStatus });
      showToast(nextStatus === 'COMPLETED' ? 'Follow-up completed' : 'Follow-up reopened', 'success');
      await loadData();
      outletCtx.refreshCounts?.();
    } catch (err) {
      showToast(err.message || 'Update failed', 'error');
    }
  };

  const handleReschedule = async (e) => {
    e.preventDefault();
    if (!reschedTarget) return;
    try {
      await api.put(`/followups/${reschedTarget.id}`, {
        dueDate: new Date(reschedDate).toISOString(),
      });
      showToast('Follow-up rescheduled', 'success');
      setReschedTarget(null);
      await loadData();
    } catch (err) {
      showToast(err.message || 'Reschedule failed', 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.del(`/followups/${deleteTarget.id}`);
      showToast('Follow-up deleted', 'success');
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      showToast(err.message || 'Delete failed', 'error');
    }
  };

  const handleGenerateAiDraft = async (fu) => {
    setDraftingId(fu.id);
    try {
      const res = await api.post('/ai/generate-followup', {
        leadId: fu.leadId,
        followUpId: fu.id,
        taskTitle: fu.title,
        channel: fu.channel,
        queueForApproval: true,
      });
      setAiPreview({ followUp: fu, ...res });
      showToast(`Draft queued in Approval Queue (${res.approval?.code})`, 'success');
      await loadData();
      outletCtx.refreshCounts?.();
    } catch (err) {
      showToast(err.message || 'Failed to generate AI follow-up', 'error');
    } finally {
      setDraftingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="text-[11px] font-mono text-primary uppercase tracking-widest mb-1">
            MODULE 05 · SMART FOLLOW-UP AGENT
          </div>
          <h1 className="font-display text-3xl font-bold text-on-surface">Follow-up Cadence</h1>
        </div>
        <button
          onClick={() => setCreateOpen(true)}
          disabled={leads.length === 0}
          className="px-4 py-2.5 bg-primary text-on-primary text-xs font-mono font-bold uppercase tracking-wider inline-flex items-center gap-2 disabled:opacity-50"
        >
          <Plus className="w-4 h-4" /> New Follow-up
        </button>
      </div>

      {/* Buckets & Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-surface-container border border-outline-variant/50 p-4">
        <div className="flex flex-wrap gap-2">
          {BUCKETS.map((b) => (
            <button
              key={b.key}
              onClick={() => setBucket(b.key)}
              className={`px-3 py-1.5 text-xs font-mono uppercase border transition-colors ${
                bucket === b.key
                  ? 'bg-primary text-on-primary border-primary font-bold'
                  : 'bg-surface-low text-on-surface-variant border-outline-variant hover:border-primary'
              }`}
            >
              {b.label} ({counts[b.key] ?? 0})
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center bg-surface-low border border-outline-variant px-3 py-1.5">
            <Search className="w-3.5 h-3.5 text-outline mr-2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks..."
              className="bg-transparent border-none outline-none text-xs font-mono text-on-surface"
            />
          </div>
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
            className="px-3 py-1.5 bg-surface-low border border-outline-variant text-xs font-mono text-on-surface"
          >
            <option value="ALL">Priority: ALL</option>
            <option value="HIGH">HIGH</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="LOW">LOW</option>
          </select>
        </div>
      </div>

      {aiPreview && (
        <div className="bg-surface-container border border-primary/50 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-xs font-mono font-bold text-primary uppercase">
              AI Follow-up Draft Queued for Approval ({aiPreview.approval?.code})
            </div>
            <button onClick={() => setAiPreview(null)} className="text-outline hover:text-on-surface">
              <X className="w-4 h-4" />
            </button>
          </div>
          <AiModeBanner
            isFallback={aiPreview.draft?.isFallback}
            modelUsed={aiPreview.draft?.modelUsed}
            notice={aiPreview.draft?.notice}
          />
          <div className="p-3 bg-surface-low border border-outline-variant/40 text-xs font-mono whitespace-pre-wrap text-on-surface">
            {aiPreview.draft?.messageDraft}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-outline">
            <span>
              Recommended next follow-up date: <strong className="text-on-surface">{new Date(aiPreview.recommendedNextDate).toLocaleDateString()}</strong> · Channel: {aiPreview.recommendation?.channel}
            </span>
            <Link to="/app/approvals" className="text-primary font-bold hover:underline">
              Open Approval Queue →
            </Link>
          </div>
        </div>
      )}

      {/* List */}
      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : followUps.length === 0 ? (
        <EmptyState
          icon={Clock}
          title="No follow-ups in this view"
          description="Schedule a follow-up task or switch tabs to review completed history."
        />
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {followUps.map((fu) => {
            const overdue = fu.status === 'PENDING' && new Date(fu.dueDate) < new Date();
            return (
              <div
                key={fu.id}
                className={`bg-surface-container border p-5 flex flex-col justify-between gap-4 ${
                  overdue ? 'border-error/60' : fu.status === 'COMPLETED' ? 'border-success/40' : 'border-outline-variant/50'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono text-primary font-bold">
                      {fu.code} · {fu.channel.toUpperCase()}
                    </span>
                    <div className="flex items-center gap-2">
                      <StatusBadge value={fu.priority} />
                      <StatusBadge value={overdue ? 'OVERDUE' : fu.status} />
                    </div>
                  </div>
                  <Link
                    to={`/app/leads/${fu.leadId}`}
                    className="font-display text-lg font-bold text-on-surface hover:text-primary block"
                  >
                    {fu.lead?.company}
                  </Link>
                  <p className={`text-sm text-on-surface-variant ${fu.status === 'COMPLETED' ? 'line-through opacity-70' : ''}`}>
                    {fu.title}
                  </p>
                  <div className="text-[11px] font-mono text-outline">
                    Due: {new Date(fu.dueDate).toLocaleString()}
                    {fu.recommendedNextDate && (
                      <span className="ml-3 text-secondary">
                        · AI Next: {new Date(fu.recommendedNextDate).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-outline-variant/30">
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => handleGenerateAiDraft(fu)}
                      disabled={draftingId === fu.id}
                      className="px-3 py-1.5 border border-primary/50 text-primary text-[11px] font-mono uppercase hover:bg-primary/10 inline-flex items-center gap-1"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      {draftingId === fu.id ? 'Drafting...' : 'AI Draft → Approval'}
                    </button>
                    {fu.status !== 'COMPLETED' && (
                      <button
                        onClick={() => {
                          setReschedTarget(fu);
                          setReschedDate(new Date(fu.dueDate).toISOString().slice(0, 16));
                        }}
                        className="px-3 py-1.5 border border-outline-variant text-[11px] font-mono uppercase hover:border-primary inline-flex items-center gap-1"
                      >
                        <CalendarClock className="w-3.5 h-3.5" /> Reschedule
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setDeleteTarget(fu)}
                      className="p-1.5 border border-outline-variant/50 text-error hover:bg-error/10"
                      title="Delete follow-up"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => toggleComplete(fu)}
                      className={`px-3 py-1.5 text-[11px] font-mono font-bold uppercase inline-flex items-center gap-1 ${
                        fu.status === 'COMPLETED'
                          ? 'border border-success text-success'
                          : 'bg-primary text-on-primary'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {fu.status === 'COMPLETED' ? 'Completed' : 'Mark Complete'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <form onSubmit={handleCreate} className="w-full max-w-md bg-surface-container border border-outline-variant/60 p-6 space-y-4 text-xs font-mono">
            <div className="flex justify-between items-center">
              <h2 className="font-display text-lg font-bold text-on-surface">New Follow-up Task</h2>
              <button type="button" onClick={() => setCreateOpen(false)}><X className="w-4 h-4" /></button>
            </div>
            <label className="block space-y-1">
              <span className="text-outline uppercase">Lead Account *</span>
              <select required value={form.leadId} onChange={(e) => setForm({ ...form, leadId: e.target.value })} className="w-full px-3 py-2 bg-surface-low border border-outline-variant text-on-surface">
                {leads.map((l) => <option key={l.id} value={l.id}>{l.company} ({l.name})</option>)}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-outline uppercase">Follow-up Task *</span>
              <textarea required rows={2} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Confirm technical integration timeline..." className="w-full px-3 py-2 bg-surface-low border border-outline-variant text-on-surface" />
            </label>
            <label className="block space-y-1">
              <span className="text-outline uppercase">Due Date &amp; Time *</span>
              <input type="datetime-local" required value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} className="w-full px-3 py-2 bg-surface-low border border-outline-variant text-on-surface" />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-outline uppercase">Channel</span>
                <select value={form.channel} onChange={(e) => setForm({ ...form, channel: e.target.value })} className="w-full px-3 py-2 bg-surface-low border border-outline-variant text-on-surface">
                  <option>Email</option><option>Call</option><option>Meet</option>
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-outline uppercase">Priority</span>
                <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className="w-full px-3 py-2 bg-surface-low border border-outline-variant text-on-surface">
                  <option value="HIGH">HIGH</option><option value="MEDIUM">MEDIUM</option><option value="LOW">LOW</option>
                </select>
              </label>
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setCreateOpen(false)} className="px-4 py-2 border border-outline-variant uppercase">Cancel</button>
              <button type="submit" className="px-4 py-2 bg-primary text-on-primary font-bold uppercase">Create Task</button>
            </div>
          </form>
        </div>
      )}

      {/* Reschedule Modal */}
      {reschedTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <form onSubmit={handleReschedule} className="w-full max-w-sm bg-surface-container border border-outline-variant/60 p-6 space-y-4 text-xs font-mono">
            <h2 className="font-display text-lg font-bold text-on-surface">Reschedule {reschedTarget.code}</h2>
            <input type="datetime-local" required value={reschedDate} onChange={(e) => setReschedDate(e.target.value)} className="w-full px-3 py-2 bg-surface-low border border-outline-variant text-on-surface" />
            <div className="flex justify-end gap-3">
              <button type="button" onClick={() => setReschedTarget(null)} className="px-4 py-2 border border-outline-variant uppercase">Cancel</button>
              <button type="submit" className="px-4 py-2 bg-primary text-on-primary font-bold uppercase">Update Date</button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Follow-up"
        message={`Delete follow-up ${deleteTarget?.code}?`}
        confirmLabel="Delete"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
