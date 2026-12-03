import React, { useEffect, useState, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Sparkles,
  CalendarPlus,
  Send,
  Save,
  Trash2,
  Clock,
  History,
} from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { AiModeBanner, ConfirmDialog, LoadingSkeleton, StatusBadge } from '../../components/ui/Common';

const STATUSES = ['NEW', 'CONTACTED', 'INTERESTED', 'QUALIFIED', 'CONVERTED', 'LOST'];
const PRIORITIES = ['HIGH', 'MEDIUM', 'LOW'];

export default function LeadDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [lead, setLead] = useState(null);
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [scoring, setScoring] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Follow-up quick create
  const [fuModal, setFuModal] = useState(false);
  const [fuForm, setFuForm] = useState({
    title: '',
    dueDate: new Date(Date.now() + 86400000).toISOString().slice(0, 16),
    channel: 'Email',
    priority: 'HIGH',
  });

  const loadLead = useCallback(async () => {
    try {
      const res = await api.get(`/leads/${id}`);
      setLead(res.lead);
      setForm({
        name: res.lead.name || '',
        email: res.lead.email || '',
        phone: res.lead.phone || '',
        company: res.lead.company || '',
        source: res.lead.source || '',
        industry: res.lead.industry || '',
        status: res.lead.status || 'NEW',
        priority: res.lead.priority || 'MEDIUM',
        leadScore: res.lead.leadScore ?? 50,
        dealValue: res.lead.dealValue ?? 0,
        notes: res.lead.notes || '',
      });
    } catch (err) {
      showToast(err.message || 'Lead not found', 'error');
    } finally {
      setLoading(false);
    }
  }, [id, showToast]);

  useEffect(() => {
    loadLead();
  }, [loadLead]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put(`/leads/${id}`, form);
      showToast('Lead dossier saved to PostgreSQL', 'success');
      await loadLead();
    } catch (err) {
      showToast(err.message || 'Save failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRescore = async () => {
    setScoring(true);
    try {
      const res = await api.post('/ai/score-lead', { leadId: id });
      showToast(`AI Score updated: ${res.result.score}/100 (${res.result.priority})`, 'success');
      await loadLead();
    } catch (err) {
      showToast(err.message || 'Scoring failed', 'error');
    } finally {
      setScoring(false);
    }
  };

  const handleQueueAiFollowUp = async () => {
    setDrafting(true);
    try {
      const res = await api.post('/ai/generate-followup', {
        leadId: id,
        channel: 'Email',
        queueForApproval: true,
      });
      showToast(
        `AI follow-up draft queued (${res.approval?.code}) in Approval Queue`,
        'success'
      );
      await loadLead();
    } catch (err) {
      showToast(err.message || 'Failed to draft follow-up', 'error');
    } finally {
      setDrafting(false);
    }
  };

  const handleCreateFollowUp = async (e) => {
    e.preventDefault();
    try {
      await api.post('/followups', {
        leadId: id,
        title: fuForm.title,
        dueDate: new Date(fuForm.dueDate).toISOString(),
        channel: fuForm.channel,
        priority: fuForm.priority,
      });
      showToast('Follow-up scheduled', 'success');
      setFuModal(false);
      setFuForm({ ...fuForm, title: '' });
      await loadLead();
    } catch (err) {
      showToast(err.message || 'Failed to schedule follow-up', 'error');
    }
  };

  const handleDelete = async () => {
    try {
      await api.del(`/leads/${id}`);
      showToast('Lead deleted', 'success');
      navigate('/app/leads');
    } catch (err) {
      showToast(err.message || 'Delete failed', 'error');
    }
  };

  if (loading) return <LoadingSkeleton rows={6} />;
  if (!lead || !form) {
    return (
      <div className="space-y-4">
        <p className="text-sm font-mono text-outline">Lead not found.</p>
        <Link to="/app/leads" className="text-xs font-mono text-primary hover:underline">
          ← Back to Leads
        </Link>
      </div>
    );
  }

  const latestAi = lead.aiResults?.[0];

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link to="/app/leads" className="px-3 py-2 border border-outline-variant text-xs font-mono hover:border-primary inline-flex items-center gap-1.5">
            <ArrowLeft className="w-3.5 h-3.5" /> Leads
          </Link>
          <span className="text-xs font-mono text-outline">MODULE 04 · {lead.code}</span>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            onClick={handleRescore}
            disabled={scoring}
            className="px-3.5 py-2 border border-primary/50 text-primary text-xs font-mono uppercase hover:bg-primary/10 inline-flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" /> {scoring ? 'Scoring...' : 'AI Re-Score'}
          </button>
          <button
            onClick={() => setFuModal(true)}
            className="px-3.5 py-2 border border-outline-variant text-on-surface text-xs font-mono uppercase hover:border-primary inline-flex items-center gap-1.5"
          >
            <CalendarPlus className="w-3.5 h-3.5" /> Schedule Follow-up
          </button>
          <button
            onClick={handleQueueAiFollowUp}
            disabled={drafting}
            className="px-3.5 py-2 bg-primary text-on-primary text-xs font-mono font-bold uppercase inline-flex items-center gap-1.5"
          >
            <Send className="w-3.5 h-3.5" /> {drafting ? 'Drafting...' : 'AI Draft → Approval Queue'}
          </button>
          <button
            onClick={() => setConfirmDelete(true)}
            className="px-3.5 py-2 border border-error/50 text-error text-xs font-mono uppercase hover:bg-error/10 inline-flex items-center gap-1.5"
          >
            <Trash2 className="w-3.5 h-3.5" /> Delete
          </button>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Editable Dossier */}
        <form onSubmit={handleSave} className="lg:col-span-7 bg-surface-container border border-outline-variant/50 p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-outline-variant/30 pb-4">
            <div>
              <div className="text-[10px] font-mono text-primary uppercase tracking-widest">
                {lead.category || lead.industry}
              </div>
              <h1 className="font-display text-3xl font-bold text-on-surface mt-1">{lead.company}</h1>
              <p className="text-xs font-mono text-outline mt-0.5">
                {lead.name} · Created {new Date(lead.createdAt).toLocaleDateString()}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="px-3 py-1.5 bg-primary/10 border border-primary/40 text-primary font-mono text-sm font-bold">
                {lead.leadScore}/100 SCORE
              </div>
              <StatusBadge value={lead.priority} />
              <StatusBadge value={lead.status} />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 text-xs font-mono">
            <label className="space-y-1">
              <span className="text-outline uppercase">Contact Name</span>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 bg-surface-low border border-outline-variant text-on-surface" />
            </label>
            <label className="space-y-1">
              <span className="text-outline uppercase">Company</span>
              <input value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} className="w-full px-3 py-2 bg-surface-low border border-outline-variant text-on-surface" />
            </label>
            <label className="space-y-1">
              <span className="text-outline uppercase">Email</span>
              <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3 py-2 bg-surface-low border border-outline-variant text-on-surface" />
            </label>
            <label className="space-y-1">
              <span className="text-outline uppercase">Phone</span>
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full px-3 py-2 bg-surface-low border border-outline-variant text-on-surface" />
            </label>
            <label className="space-y-1">
              <span className="text-outline uppercase">Status</span>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="w-full px-3 py-2 bg-surface-low border border-outline-variant text-on-surface">
                {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-outline uppercase">Priority</span>
              <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className="w-full px-3 py-2 bg-surface-low border border-outline-variant text-on-surface">
                {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-outline uppercase">Industry</span>
              <input value={form.industry} onChange={(e) => setForm({ ...form, industry: e.target.value })} className="w-full px-3 py-2 bg-surface-low border border-outline-variant text-on-surface" />
            </label>
            <label className="space-y-1">
              <span className="text-outline uppercase">Est. Deal Value ($)</span>
              <input type="number" min="0" value={form.dealValue} onChange={(e) => setForm({ ...form, dealValue: Number(e.target.value) })} className="w-full px-3 py-2 bg-surface-low border border-outline-variant text-on-surface" />
            </label>
            <label className="space-y-1 sm:col-span-2">
              <span className="text-outline uppercase">Operator Notes</span>
              <textarea rows={4} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full px-3 py-2 bg-surface-low border border-outline-variant text-on-surface" />
            </label>
          </div>

          <div className="flex justify-end">
            <button type="submit" disabled={saving} className="px-5 py-2.5 bg-primary text-on-primary text-xs font-mono font-bold uppercase inline-flex items-center gap-2">
              <Save className="w-3.5 h-3.5" /> {saving ? 'Saving...' : 'Save Dossier Changes'}
            </button>
          </div>
        </form>

        {/* Right Column: AI Recommendations, Follow-up History, Activity Timeline */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-surface-container border border-outline-variant/50 p-6 space-y-3">
            <h2 className="font-display text-lg font-bold flex items-center gap-2 text-primary">
              <Sparkles className="w-4 h-4" /> AI Recommendations
            </h2>
            {latestAi ? (
              <div className="space-y-3">
                <AiModeBanner isFallback={latestAi.isFallback} modelUsed={latestAi.modelUsed} />
                <p className="text-xs font-mono text-on-surface-variant leading-relaxed">
                  {latestAi.outputJson?.scored?.rationale ||
                    latestAi.outputJson?.rationale ||
                    lead.aiSummary ||
                    'AI evaluation stored.'}
                </p>
                {(latestAi.outputJson?.scored?.nextSteps || latestAi.outputJson?.nextSteps || []).map((st, idx) => (
                  <div key={idx} className="p-2.5 bg-surface-high border border-outline-variant/40 text-xs font-mono text-on-surface">
                    • {st}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs font-mono text-outline">
                {lead.aiSummary || 'Click "AI Re-Score" above to generate fresh scoring & next steps.'}
              </p>
            )}
          </div>

          <div className="bg-surface-container border border-outline-variant/50 p-6 space-y-3">
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <Clock className="w-4 h-4 text-secondary" /> Follow-up History ({lead.followUps?.length || 0})
            </h2>
            <div className="space-y-2.5 max-h-60 overflow-y-auto">
              {(lead.followUps || []).length === 0 ? (
                <p className="text-xs font-mono text-outline">No follow-ups scheduled for this account.</p>
              ) : (
                lead.followUps.map((f) => (
                  <div key={f.id} className="p-3 bg-surface-high border border-outline-variant/40 text-xs font-mono">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-primary">{f.code} · {f.channel}</span>
                      <StatusBadge value={f.status} />
                    </div>
                    <div className="text-on-surface mt-1">{f.title}</div>
                    <div className="text-[10px] text-outline mt-1">Due: {new Date(f.dueDate).toLocaleString()}</div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="bg-surface-container border border-outline-variant/50 p-6 space-y-3">
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <History className="w-4 h-4 text-primary" /> Activity Timeline
            </h2>
            <div className="space-y-2.5 max-h-60 overflow-y-auto">
              {(lead.activityLogs || []).length === 0 ? (
                <p className="text-xs font-mono text-outline">No activity recorded yet.</p>
              ) : (
                lead.activityLogs.map((a) => (
                  <div key={a.id} className="border-l-2 border-primary/40 pl-3 py-1 text-xs font-mono">
                    <div className="text-on-surface">{a.description}</div>
                    <div className="text-[10px] text-outline mt-0.5">
                      {a.actionType} · {new Date(a.createdAt).toLocaleString()}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Quick Follow-up Modal */}
      {fuModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <form onSubmit={handleCreateFollowUp} className="w-full max-w-md bg-surface-container border border-outline-variant/60 p-6 space-y-4 text-xs font-mono">
            <h3 className="font-display text-lg font-bold text-on-surface">Schedule Follow-up for {lead.company}</h3>
            <label className="block space-y-1">
              <span className="text-outline uppercase">Task *</span>
              <input required value={fuForm.title} onChange={(e) => setFuForm({ ...fuForm, title: e.target.value })} placeholder="Send pricing proposal..." className="w-full px-3 py-2 bg-surface-low border border-outline-variant text-on-surface" />
            </label>
            <label className="block space-y-1">
              <span className="text-outline uppercase">Due Date &amp; Time *</span>
              <input type="datetime-local" required value={fuForm.dueDate} onChange={(e) => setFuForm({ ...fuForm, dueDate: e.target.value })} className="w-full px-3 py-2 bg-surface-low border border-outline-variant text-on-surface" />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-outline uppercase">Channel</span>
                <select value={fuForm.channel} onChange={(e) => setFuForm({ ...fuForm, channel: e.target.value })} className="w-full px-3 py-2 bg-surface-low border border-outline-variant text-on-surface">
                  <option>Email</option><option>Call</option><option>Meet</option>
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-outline uppercase">Priority</span>
                <select value={fuForm.priority} onChange={(e) => setFuForm({ ...fuForm, priority: e.target.value })} className="w-full px-3 py-2 bg-surface-low border border-outline-variant text-on-surface">
                  <option>HIGH</option><option>MEDIUM</option><option>LOW</option>
                </select>
              </label>
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setFuModal(false)} className="px-4 py-2 border border-outline-variant uppercase">Cancel</button>
              <button type="submit" className="px-4 py-2 bg-primary text-on-primary font-bold uppercase">Schedule</button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={confirmDelete}
        title="Delete Lead"
        message={`Delete ${lead.company} (${lead.code}) permanently?`}
        confirmLabel="Delete"
        danger
        onCancel={() => setConfirmDelete(false)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
