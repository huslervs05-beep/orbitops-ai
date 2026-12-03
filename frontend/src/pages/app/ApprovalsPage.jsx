import React, { useEffect, useState, useCallback } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { CheckSquare, Check, X as XIcon, Edit3, ExternalLink } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { EmptyState, LoadingSkeleton, StatusBadge } from '../../components/ui/Common';

const FILTERS = ['ALL', 'PENDING', 'APPROVED', 'REJECTED'];

export default function ApprovalsPage() {
  const { showToast } = useToast();
  const outletCtx = useOutletContext() || {};
  const [approvals, setApprovals] = useState([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);

  const [editingId, setEditingId] = useState(null);
  const [editContent, setEditContent] = useState('');
  const [busyId, setBusyId] = useState(null);

  const loadApprovals = useCallback(async () => {
    try {
      const res = await api.get(`/approvals?status=${statusFilter}`);
      setApprovals(res.approvals || []);
    } catch (err) {
      showToast(err.message || 'Failed to load Approval Queue', 'error');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, showToast]);

  useEffect(() => {
    loadApprovals();
  }, [loadApprovals]);

  const startEdit = (item) => {
    setEditingId(item.id);
    setEditContent(item.editedContent || item.proposedContent);
  };

  const saveEdit = async (id) => {
    try {
      await api.put(`/approvals/${id}`, { editedContent: editContent });
      showToast('Draft updated', 'success');
      setEditingId(null);
      await loadApprovals();
    } catch (err) {
      showToast(err.message || 'Failed to save edit', 'error');
    }
  };

  const handleApprove = async (item) => {
    setBusyId(item.id);
    try {
      const body = editingId === item.id ? { editedContent: editContent } : {};
      const res = await api.post(`/approvals/${item.id}/approve`, body);
      showToast(`Approved & executed ${item.code}`, 'success');
      setEditingId(null);
      await loadApprovals();
      outletCtx.refreshCounts?.();
      if (res.approval?.executionResult) {
        showToast(res.approval.executionResult, 'info');
      }
    } catch (err) {
      showToast(err.message || 'Approval failed', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (item) => {
    setBusyId(item.id);
    try {
      await api.post(`/approvals/${item.id}/reject`, { reason: 'Rejected in Approval Queue' });
      showToast(`Rejected ${item.code} (no action executed)`, 'info');
      await loadApprovals();
      outletCtx.refreshCounts?.();
    } catch (err) {
      showToast(err.message || 'Reject failed', 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="text-[11px] font-mono text-primary uppercase tracking-widest mb-1">
            MODULE 08 · HUMAN-IN-THE-LOOP GATE
          </div>
          <h1 className="font-display text-3xl font-bold text-on-surface">Approval Queue</h1>
          <p className="text-xs font-mono text-outline mt-1">
            All AI-generated messages and operational actions require human review before execution.
          </p>
        </div>

        <div className="flex gap-2">
          {FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setStatusFilter(f)}
              className={`px-3.5 py-2 text-xs font-mono uppercase border ${
                statusFilter === f
                  ? 'bg-primary text-on-primary border-primary font-bold'
                  : 'bg-surface-container text-on-surface-variant border-outline-variant hover:border-primary'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : approvals.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title="Approval Queue is clear"
          description="Generate an AI follow-up draft or customer query reply to review it here."
        />
      ) : (
        <div className="space-y-4">
          {approvals.map((item) => {
            const isEditing = editingId === item.id;
            const displayContent = item.editedContent || item.proposedContent;
            return (
              <div
                key={item.id}
                className="bg-surface-container border border-outline-variant/60 p-6 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                      <span className="text-primary font-bold">{item.code}</span>
                      <span className="text-outline">· {item.actionType.replace(/_/g, ' ')}</span>
                      {item.isAiFallback && (
                        <span className="px-2 py-0.5 bg-tertiary/10 border border-tertiary/40 text-tertiary text-[10px]">
                          DEMO FALLBACK DRAFT
                        </span>
                      )}
                    </div>
                    <h2 className="font-display text-xl font-bold text-on-surface">{item.title}</h2>
                    <p className="text-xs font-mono text-outline">
                      AI Rationale: {item.aiRecommendation}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <StatusBadge value={item.status} />
                    {item.leadId && (
                      <Link
                        to={`/app/leads/${item.leadId}`}
                        className="px-2.5 py-1 border border-outline-variant text-[11px] font-mono hover:border-primary inline-flex items-center gap-1"
                      >
                        View Lead <ExternalLink className="w-3 h-3" />
                      </Link>
                    )}
                    {item.queryId && !item.leadId && (
                      <Link
                        to="/app/queries"
                        className="px-2.5 py-1 border border-outline-variant text-[11px] font-mono hover:border-primary inline-flex items-center gap-1"
                      >
                        View Query <ExternalLink className="w-3 h-3" />
                      </Link>
                    )}
                  </div>
                </div>

                {/* Proposed / Editable Content */}
                {isEditing ? (
                  <div className="space-y-2">
                    <textarea
                      rows={5}
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      className="w-full p-3 bg-surface-low border border-primary text-xs font-mono text-on-surface"
                    />
                    <div className="flex gap-2 justify-end">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="px-3 py-1.5 border border-outline-variant text-xs font-mono uppercase"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => saveEdit(item.id)}
                        className="px-3 py-1.5 bg-secondary text-surface text-xs font-mono font-bold uppercase"
                      >
                        Save Draft
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="p-4 bg-surface-low border border-outline-variant/40 text-xs font-mono text-on-surface whitespace-pre-wrap">
                    {displayContent}
                  </div>
                )}

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-outline-variant/30 text-xs font-mono">
                  <div className="text-[11px] text-outline">
                    Created {new Date(item.createdAt).toLocaleString()}
                    {item.executionResult && (
                      <div className="text-on-surface-variant mt-1">
                        Result: <strong>{item.executionResult}</strong>
                      </div>
                    )}
                  </div>

                  {item.status === 'PENDING' && (
                    <div className="flex flex-wrap gap-2">
                      {!isEditing && (
                        <button
                          onClick={() => startEdit(item)}
                          className="px-3.5 py-2 border border-outline-variant text-on-surface hover:border-primary uppercase inline-flex items-center gap-1.5"
                        >
                          <Edit3 className="w-3.5 h-3.5" /> Edit
                        </button>
                      )}
                      <button
                        onClick={() => handleReject(item)}
                        disabled={busyId === item.id}
                        className="px-3.5 py-2 border border-error/50 text-error hover:bg-error/10 uppercase inline-flex items-center gap-1.5"
                      >
                        <XIcon className="w-3.5 h-3.5" /> Reject
                      </button>
                      <button
                        onClick={() => handleApprove(item)}
                        disabled={busyId === item.id}
                        className="px-4 py-2 bg-primary text-on-primary font-bold uppercase inline-flex items-center gap-1.5 hover:brightness-110"
                      >
                        <Check className="w-3.5 h-3.5" />
                        {busyId === item.id ? 'Executing...' : 'Approve & Execute'}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
