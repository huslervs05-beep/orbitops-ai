import React, { useEffect, useState, useCallback } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { Plus, Search, Sparkles, Send, MessageSquare, X } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { EmptyState, LoadingSkeleton, StatusBadge } from '../../components/ui/Common';

const CATEGORIES = ['ALL', 'PAYMENT', 'ORDER', 'DELIVERY', 'PRODUCT', 'TECHNICAL', 'ACCOUNT', 'REFUND', 'GENERAL'];
const STATUSES = ['ALL', 'NEW', 'ASSIGNED', 'IN_PROGRESS', 'WAITING', 'RESOLVED'];
const PRIORITIES = ['ALL', 'HIGH', 'MEDIUM', 'LOW'];

export default function QueriesPage() {
  const { showToast } = useToast();
  const outletCtx = useOutletContext() || {};
  const [queries, setQueries] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [team, setTeam] = useState([]);
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('ALL');
  const [status, setStatus] = useState('ALL');
  const [priority, setPriority] = useState('ALL');

  const [draftText, setDraftText] = useState('');
  const [busyAi, setBusyAi] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    customerName: '',
    customerEmail: '',
    subject: '',
    message: '',
    leadId: '',
    autoClassify: true,
  });

  const loadQueries = useCallback(async () => {
    try {
      const qs = new URLSearchParams({ search, category, status, priority });
      const [qRes, tRes, lRes] = await Promise.all([
        api.get(`/queries?${qs}`),
        api.get('/auth/team'),
        api.get('/leads?limit=100'),
      ]);
      const list = qRes.queries || [];
      setQueries(list);
      setTeam(tRes.members || []);
      setLeads(lRes.leads || []);
      setSelectedId((prev) => {
        const stillExists = list.some((x) => x.id === prev);
        return stillExists ? prev : list[0]?.id || null;
      });
    } catch (err) {
      showToast(err.message || 'Failed to load queries', 'error');
    } finally {
      setLoading(false);
    }
  }, [search, category, status, priority, showToast]);

  useEffect(() => {
    const t = setTimeout(loadQueries, 180);
    return () => clearTimeout(t);
  }, [loadQueries]);

  const selected = queries.find((q) => q.id === selectedId) || null;

  useEffect(() => {
    setDraftText(selected?.aiSuggestedResponse || '');
  }, [selected?.id, selected?.aiSuggestedResponse]);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/queries', {
        ...form,
        leadId: form.leadId || null,
      });
      showToast(
        `Query ${res.query.code} created & classified as ${res.query.category} (${res.query.priority})`,
        'success'
      );
      setCreateOpen(false);
      setForm({ customerName: '', customerEmail: '', subject: '', message: '', leadId: '', autoClassify: true });
      await loadQueries();
      setSelectedId(res.query.id);
      outletCtx.refreshCounts?.();
    } catch (err) {
      showToast(err.message || 'Failed to create query', 'error');
    }
  };

  const handleUpdateField = async (patch) => {
    if (!selected) return;
    try {
      await api.put(`/queries/${selected.id}`, patch);
      showToast('Query updated', 'success');
      await loadQueries();
      outletCtx.refreshCounts?.();
    } catch (err) {
      showToast(err.message || 'Update failed', 'error');
    }
  };

  const handleAiClassify = async () => {
    if (!selected) return;
    setBusyAi(true);
    try {
      const res = await api.post('/ai/classify-query', { queryId: selected.id });
      showToast(
        `AI classified: ${res.classification.category} · ${res.classification.priority} (${res.classification.sentiment})`,
        'success'
      );
      await loadQueries();
    } catch (err) {
      showToast(err.message || 'AI classification failed', 'error');
    } finally {
      setBusyAi(false);
    }
  };

  const handleGenerateAndQueue = async () => {
    if (!selected) return;
    setBusyAi(true);
    try {
      const res = await api.post('/ai/generate-response', {
        queryId: selected.id,
        queueForApproval: true,
      });
      setDraftText(res.draft.responseDraft);
      showToast(`AI response drafted & queued (${res.approval?.code}) for human approval`, 'success');
      await loadQueries();
      outletCtx.refreshCounts?.();
    } catch (err) {
      showToast(err.message || 'Failed to generate AI reply', 'error');
    } finally {
      setBusyAi(false);
    }
  };

  const handleQueueEditedDraft = async () => {
    if (!selected || !draftText.trim()) return;
    try {
      await api.put(`/queries/${selected.id}`, { aiSuggestedResponse: draftText });
      const res = await api.post('/approvals', {
        actionType: 'QUERY_RESPONSE',
        title: `Query Reply: ${selected.code} — ${selected.subject}`,
        aiRecommendation: selected.aiNextAction || 'Operator-edited customer query response',
        proposedContent: draftText,
        leadId: selected.leadId || null,
        queryId: selected.id,
        entityLabel: `${selected.customerName} (${selected.code})`,
      });
      showToast(`Edited reply queued in Approval Queue (${res.approval.code})`, 'success');
      await loadQueries();
      outletCtx.refreshCounts?.();
    } catch (err) {
      showToast(err.message || 'Failed to queue reply', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="text-[11px] font-mono text-primary uppercase tracking-widest mb-1">
            MODULE 06 · AI CUSTOMER QUERY MANAGEMENT
          </div>
          <h1 className="font-display text-3xl font-bold text-on-surface">Customer Query Inbox</h1>
        </div>
        <button
          onClick={() => setCreateOpen(true)}
          className="px-4 py-2.5 bg-primary text-on-primary text-xs font-mono font-bold uppercase tracking-wider inline-flex items-center gap-2"
        >
          <Plus className="w-4 h-4" /> New Customer Query
        </button>
      </div>

      {/* Filters */}
      <div className="bg-surface-container border border-outline-variant/50 p-4 flex flex-col xl:flex-row gap-3 justify-between">
        <div className="flex items-center bg-surface-low border border-outline-variant px-3 py-2 flex-1 max-w-md">
          <Search className="w-4 h-4 text-outline mr-2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search subject, customer, code..."
            className="bg-transparent border-none outline-none text-xs font-mono text-on-surface w-full"
          />
        </div>
        <div className="flex flex-wrap gap-2.5">
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="px-3 py-2 bg-surface-low border border-outline-variant text-xs font-mono text-on-surface">
            {CATEGORIES.map((c) => <option key={c} value={c}>Category: {c}</option>)}
          </select>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="px-3 py-2 bg-surface-low border border-outline-variant text-xs font-mono text-on-surface">
            {STATUSES.map((s) => <option key={s} value={s}>Status: {s}</option>)}
          </select>
          <select value={priority} onChange={(e) => setPriority(e.target.value)} className="px-3 py-2 bg-surface-low border border-outline-variant text-xs font-mono text-on-surface">
            {PRIORITIES.map((p) => <option key={p} value={p}>Priority: {p}</option>)}
          </select>
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : queries.length === 0 ? (
        <EmptyState
          icon={MessageSquare}
          title="No customer queries found"
          description="Create an inbound customer query to test AI categorization, urgency detection, and response drafting."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Inbox List */}
          <div className="lg:col-span-5 space-y-2.5">
            {queries.map((q) => (
              <button
                key={q.id}
                onClick={() => setSelectedId(q.id)}
                className={`w-full text-left p-4 border transition-colors ${
                  selected?.id === q.id
                    ? 'bg-surface-high border-primary'
                    : 'bg-surface-container border-outline-variant/40 hover:border-outline'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] font-mono mb-1.5">
                  <span className="text-primary font-bold">{q.code} · {q.category}</span>
                  <div className="flex items-center gap-1.5">
                    <StatusBadge value={q.priority} />
                    <StatusBadge value={q.status} />
                  </div>
                </div>
                <div className="font-display font-bold text-sm text-on-surface truncate">{q.subject}</div>
                <div className="text-xs font-mono text-outline mt-1 truncate">
                  {q.customerName} · Urgency {q.urgencyScore}/100 ({q.sentiment})
                </div>
              </button>
            ))}
          </div>

          {/* Detail Pane */}
          {selected && (
            <div className="lg:col-span-7 bg-surface-container border border-outline-variant/50 p-6 space-y-5">
              <div className="border-b border-outline-variant/30 pb-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-mono text-primary font-bold">
                    {selected.code} · {selected.customerName}
                  </span>
                  <button
                    onClick={handleAiClassify}
                    disabled={busyAi}
                    className="px-3 py-1.5 border border-primary/50 text-primary text-[11px] font-mono uppercase hover:bg-primary/10 inline-flex items-center gap-1"
                  >
                    <Sparkles className="w-3.5 h-3.5" /> Re-Classify with AI
                  </button>
                </div>
                <h2 className="font-display text-2xl font-bold text-on-surface">{selected.subject}</h2>
                <div className="flex flex-wrap gap-2 text-[11px] font-mono text-outline">
                  <span>Urgency: <strong className="text-on-surface">{selected.urgencyScore}/100</strong></span>
                  <span>· Sentiment: <strong className="text-on-surface">{selected.sentiment}</strong></span>
                  {selected.lead && (
                    <span>
                      · Account:{' '}
                      <Link to={`/app/leads/${selected.lead.id}`} className="text-primary hover:underline">
                        {selected.lead.company}
                      </Link>
                    </span>
                  )}
                </div>
              </div>

              <div className="p-4 bg-surface-low border border-outline-variant/40 text-sm text-on-surface-variant leading-relaxed">
                {selected.message}
              </div>

              {/* Controls: Category, Status, Priority, Assignee */}
              <div className="grid sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs font-mono">
                <label className="space-y-1">
                  <span className="text-[10px] text-outline uppercase">Category</span>
                  <select value={selected.category} onChange={(e) => handleUpdateField({ category: e.target.value })} className="w-full px-2.5 py-2 bg-surface-low border border-outline-variant text-on-surface">
                    {CATEGORIES.filter((c) => c !== 'ALL').map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] text-outline uppercase">Priority</span>
                  <select value={selected.priority} onChange={(e) => handleUpdateField({ priority: e.target.value })} className="w-full px-2.5 py-2 bg-surface-low border border-outline-variant text-on-surface">
                    {PRIORITIES.filter((p) => p !== 'ALL').map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] text-outline uppercase">Status</span>
                  <select value={selected.status} onChange={(e) => handleUpdateField({ status: e.target.value })} className="w-full px-2.5 py-2 bg-surface-low border border-outline-variant text-on-surface">
                    {STATUSES.filter((s) => s !== 'ALL').map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] text-outline uppercase">Assignee</span>
                  <select value={selected.assignedToId || ''} onChange={(e) => handleUpdateField({ assignedToId: e.target.value || null })} className="w-full px-2.5 py-2 bg-surface-low border border-outline-variant text-on-surface">
                    <option value="">Unassigned</option>
                    {team.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </select>
                </label>
              </div>

              {selected.aiNextAction && (
                <div className="p-3 bg-secondary/10 border border-secondary/30 text-xs font-mono text-secondary">
                  <strong>Recommended Next Action:</strong> {selected.aiNextAction}
                </div>
              )}

              {/* Editable AI Draft Response + Approval Queue routing */}
              <div className="space-y-2.5 pt-2 border-t border-outline-variant/30">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold text-primary uppercase">
                    Suggested Response (Requires Approval Before Sending)
                  </span>
                  <button
                    type="button"
                    onClick={handleGenerateAndQueue}
                    disabled={busyAi}
                    className="text-xs font-mono text-primary hover:underline inline-flex items-center gap-1"
                  >
                    <Sparkles className="w-3.5 h-3.5" /> Regenerate AI Draft &amp; Queue
                  </button>
                </div>

                <textarea
                  rows={5}
                  value={draftText}
                  onChange={(e) => setDraftText(e.target.value)}
                  placeholder="Write or generate an AI response..."
                  className="w-full p-3 bg-surface-low border border-outline-variant focus:border-primary text-xs font-mono text-on-surface"
                />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <Link to="/app/approvals" className="text-xs font-mono text-outline hover:text-primary">
                    View Approval Queue →
                  </Link>
                  <button
                    type="button"
                    onClick={handleQueueEditedDraft}
                    className="px-4 py-2.5 bg-primary text-on-primary text-xs font-mono font-bold uppercase inline-flex items-center gap-2"
                  >
                    <Send className="w-3.5 h-3.5" /> Submit Edited Reply to Approval Queue
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Create Query Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <form onSubmit={handleCreate} className="w-full max-w-lg bg-surface-container border border-outline-variant/60 p-6 space-y-4 text-xs font-mono">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-on-surface">Log Customer Query</h2>
              <button type="button" onClick={() => setCreateOpen(false)}><X className="w-4 h-4" /></button>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="text-outline uppercase">Customer Name *</span>
                <input required value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} className="w-full px-3 py-2 bg-surface-low border border-outline-variant text-on-surface" />
              </label>
              <label className="space-y-1">
                <span className="text-outline uppercase">Customer Email</span>
                <input type="email" value={form.customerEmail} onChange={(e) => setForm({ ...form, customerEmail: e.target.value })} className="w-full px-3 py-2 bg-surface-low border border-outline-variant text-on-surface" />
              </label>
            </div>
            <label className="block space-y-1">
              <span className="text-outline uppercase">Related Lead (Optional)</span>
              <select value={form.leadId} onChange={(e) => setForm({ ...form, leadId: e.target.value })} className="w-full px-3 py-2 bg-surface-low border border-outline-variant text-on-surface">
                <option value="">None</option>
                {leads.map((l) => <option key={l.id} value={l.id}>{l.company} ({l.code})</option>)}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-outline uppercase">Subject *</span>
              <input required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="Invoice payment failure or API error..." className="w-full px-3 py-2 bg-surface-low border border-outline-variant text-on-surface" />
            </label>
            <label className="block space-y-1">
              <span className="text-outline uppercase">Customer Message *</span>
              <textarea required rows={4} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="w-full px-3 py-2 bg-surface-low border border-outline-variant text-on-surface" />
            </label>
            <label className="flex items-center gap-2 text-on-surface-variant">
              <input type="checkbox" checked={form.autoClassify} onChange={(e) => setForm({ ...form, autoClassify: e.target.checked })} />
              Auto-classify category, urgency, sentiment &amp; draft reply with AI
            </label>
            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setCreateOpen(false)} className="px-4 py-2 border border-outline-variant uppercase">Cancel</button>
              <button type="submit" className="px-4 py-2 bg-primary text-on-primary font-bold uppercase">Create &amp; Triage</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
