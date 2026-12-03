import React, { useEffect, useState, useCallback } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  Plus,
  Search,
  Upload,
  Trash2,
  Edit3,
  Sparkles,
  ArrowUpDown,
  FileSpreadsheet,
  AlertTriangle,
  CheckCircle2,
  X,
} from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { ConfirmDialog, EmptyState, LoadingSkeleton, StatusBadge } from '../../components/ui/Common';

const STATUSES = ['ALL', 'NEW', 'CONTACTED', 'INTERESTED', 'QUALIFIED', 'CONVERTED', 'LOST'];
const PRIORITIES = ['ALL', 'HIGH', 'MEDIUM', 'LOW'];
const MAPPABLE_FIELDS = [
  { value: 'ignore', label: '— Ignore Column —' },
  { value: 'name', label: 'Name' },
  { value: 'email', label: 'Email' },
  { value: 'phone', label: 'Phone' },
  { value: 'company', label: 'Company' },
  { value: 'source', label: 'Source' },
  { value: 'industry', label: 'Industry' },
  { value: 'notes', label: 'Notes' },
  { value: 'priority', label: 'Priority' },
  { value: 'status', label: 'Status' },
  { value: 'dealValue', label: 'Deal Value ($)' },
];

const BLANK_FORM = {
  name: '',
  email: '',
  phone: '',
  company: '',
  source: 'Manual',
  industry: 'Technology',
  notes: '',
  priority: 'MEDIUM',
  status: 'NEW',
  dealValue: 0,
  autoScore: true,
};

export default function LeadsPage() {
  const { showToast } = useToast();
  const outletCtx = useOutletContext() || {};
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('ALL');
  const [priority, setPriority] = useState('ALL');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState('desc');

  // Create / Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingLead, setEditingLead] = useState(null);
  const [form, setForm] = useState(BLANK_FORM);
  const [saving, setSaving] = useState(false);

  // Delete Confirm
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // CSV / XLSX Import Modal
  const [importOpen, setImportOpen] = useState(false);
  const [importFile, setImportFile] = useState(null);
  const [previewData, setPreviewData] = useState(null);
  const [customMapping, setCustomMapping] = useState({});
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [importing, setImporting] = useState(false);

  const loadLeads = useCallback(async () => {
    try {
      const qs = new URLSearchParams({
        search,
        status,
        priority,
        sortBy,
        sortOrder,
        limit: '100',
      });
      const res = await api.get(`/leads?${qs}`);
      setLeads(res.leads || []);
    } catch (err) {
      showToast(err.message || 'Failed to load leads', 'error');
    } finally {
      setLoading(false);
    }
  }, [search, status, priority, sortBy, sortOrder, showToast]);

  useEffect(() => {
    const t = setTimeout(loadLeads, 180);
    return () => clearTimeout(t);
  }, [loadLeads]);

  const openCreate = () => {
    setEditingLead(null);
    setForm(BLANK_FORM);
    setModalOpen(true);
  };

  const openEdit = (lead) => {
    setEditingLead(lead);
    setForm({
      name: lead.name || '',
      email: lead.email || '',
      phone: lead.phone || '',
      company: lead.company || '',
      source: lead.source || 'Manual',
      industry: lead.industry || 'Technology',
      notes: lead.notes || '',
      priority: lead.priority || 'MEDIUM',
      status: lead.status || 'NEW',
      dealValue: lead.dealValue || 0,
      autoScore: false,
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingLead) {
        await api.put(`/leads/${editingLead.id}`, form);
        showToast('Lead updated in PostgreSQL', 'success');
      } else {
        await api.post('/leads', form);
        showToast('Lead added & AI scored', 'success');
      }
      setModalOpen(false);
      await loadLeads();
      outletCtx.refreshCounts?.();
    } catch (err) {
      showToast(err.message || 'Failed to save lead', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.del(`/leads/${deleteTarget.id}`);
      showToast(`Deleted ${deleteTarget.company}`, 'success');
      setDeleteTarget(null);
      await loadLeads();
      outletCtx.refreshCounts?.();
    } catch (err) {
      showToast(err.message || 'Delete failed', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleScoreLead = async (lead) => {
    try {
      const res = await api.post('/ai/score-lead', { leadId: lead.id });
      showToast(
        `${lead.company} scored ${res.result.score}/100 (${res.result.priority})${res.result.isFallback ? ' [Demo Fallback]' : ''}`,
        'success'
      );
      await loadLeads();
    } catch (err) {
      showToast(err.message || 'AI scoring failed', 'error');
    }
  };

  const handlePreviewUpload = async (file, mappingOverride = null) => {
    if (!file) return;
    setImporting(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      if (mappingOverride) fd.append('mapping', JSON.stringify(mappingOverride));
      const res = await api.upload('/leads/import/preview', fd);
      setImportFile(file);
      setPreviewData(res);
      setCustomMapping(res.mapping || {});
    } catch (err) {
      showToast(err.message || 'Failed to parse file', 'error');
    } finally {
      setImporting(false);
    }
  };

  const handleConfirmImport = async () => {
    if (!previewData) return;
    const validRows = previewData.rows
      .filter((r) => !r.hasErrors)
      .map((r) => ({ ...r.mapped, isDuplicate: r.isDuplicate }));
    if (validRows.length === 0) {
      showToast('No valid rows to import.', 'error');
      return;
    }
    setImporting(true);
    try {
      const res = await api.post('/leads/import', {
        rows: validRows,
        skipDuplicates,
        autoScore: true,
      });
      showToast(
        `Imported ${res.importedCount} leads (${res.skippedCount} duplicates skipped)`,
        'success'
      );
      setImportOpen(false);
      setPreviewData(null);
      setImportFile(null);
      await loadLeads();
      outletCtx.refreshCounts?.();
    } catch (err) {
      showToast(err.message || 'Import failed', 'error');
    } finally {
      setImporting(false);
    }
  };

  const toggleSort = (field) => {
    if (sortBy === field) setSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'));
    else {
      setSortBy(field);
      setSortOrder('desc');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="text-[11px] font-mono text-primary uppercase tracking-widest mb-1">
            MODULE 03 · AI LEAD MANAGEMENT
          </div>
          <h1 className="font-display text-3xl font-bold text-on-surface">Leads Pipeline</h1>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => {
              setPreviewData(null);
              setImportFile(null);
              setImportOpen(true);
            }}
            className="px-4 py-2.5 border border-outline-variant bg-surface-container hover:border-primary text-xs font-mono uppercase tracking-wider inline-flex items-center gap-2"
          >
            <Upload className="w-4 h-4 text-primary" /> Import CSV / Excel
          </button>
          <button
            onClick={openCreate}
            className="px-4 py-2.5 bg-primary text-on-primary text-xs font-mono font-bold uppercase tracking-wider inline-flex items-center gap-2 hover:brightness-110"
          >
            <Plus className="w-4 h-4" /> Add Lead
          </button>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="bg-surface-container border border-outline-variant/50 p-4 flex flex-col lg:flex-row gap-4 justify-between">
        <div className="flex items-center bg-surface-low border border-outline-variant px-3 py-2 flex-1 max-w-md focus-within:border-primary">
          <Search className="w-4 h-4 text-outline mr-2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, company, email, code, industry..."
            className="bg-transparent border-none outline-none text-xs font-mono text-on-surface w-full"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            aria-label="Filter by status"
            className="px-3 py-2 bg-surface-low border border-outline-variant text-xs font-mono text-on-surface"
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                Status: {s}
              </option>
            ))}
          </select>

          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
            aria-label="Filter by priority"
            className="px-3 py-2 bg-surface-low border border-outline-variant text-xs font-mono text-on-surface"
          >
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                Priority: {p}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <LoadingSkeleton rows={6} />
      ) : leads.length === 0 ? (
        <EmptyState
          title="No leads match your filters"
          description="Add a lead manually or upload a CSV / XLSX spreadsheet with automatic column mapping."
          action={
            <button onClick={openCreate} className="px-4 py-2 bg-primary text-on-primary text-xs font-mono font-bold uppercase">
              + Add First Lead
            </button>
          }
        />
      ) : (
        <div className="bg-surface-container border border-outline-variant/50 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-outline-variant/40 text-[10px] font-mono uppercase text-outline bg-surface-low">
                <th className="py-3 px-4">Code</th>
                <th className="py-3 px-4 cursor-pointer" onClick={() => toggleSort('company')}>
                  <span className="inline-flex items-center gap-1">Account &amp; Contact <ArrowUpDown className="w-3 h-3" /></span>
                </th>
                <th className="py-3 px-4">Industry / Source</th>
                <th className="py-3 px-4 cursor-pointer" onClick={() => toggleSort('priority')}>
                  <span className="inline-flex items-center gap-1">Priority <ArrowUpDown className="w-3 h-3" /></span>
                </th>
                <th className="py-3 px-4 cursor-pointer" onClick={() => toggleSort('leadScore')}>
                  <span className="inline-flex items-center gap-1">AI Score <ArrowUpDown className="w-3 h-3" /></span>
                </th>
                <th className="py-3 px-4 cursor-pointer" onClick={() => toggleSort('status')}>
                  <span className="inline-flex items-center gap-1">Status <ArrowUpDown className="w-3 h-3" /></span>
                </th>
                <th className="py-3 px-4 text-right cursor-pointer" onClick={() => toggleSort('dealValue')}>
                  <span className="inline-flex items-center gap-1 justify-end">Value <ArrowUpDown className="w-3 h-3" /></span>
                </th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/25 text-xs font-mono">
              {leads.map((l) => (
                <tr key={l.id} className="hover:bg-surface-high/50 transition-colors">
                  <td className="py-3.5 px-4 text-primary font-bold">{l.code}</td>
                  <td className="py-3.5 px-4">
                    <Link to={`/app/leads/${l.id}`} className="font-sans text-sm font-semibold text-on-surface hover:text-primary">
                      {l.company}
                    </Link>
                    <div className="text-[11px] text-outline">{l.name} {l.email ? `· ${l.email}` : ''}</div>
                  </td>
                  <td className="py-3.5 px-4 text-on-surface-variant">
                    <div>{l.industry}</div>
                    <div className="text-[10px] text-outline">{l.source}</div>
                  </td>
                  <td className="py-3.5 px-4"><StatusBadge value={l.priority} /></td>
                  <td className="py-3.5 px-4 font-bold text-primary">{l.leadScore}/100</td>
                  <td className="py-3.5 px-4"><StatusBadge value={l.status} /></td>
                  <td className="py-3.5 px-4 text-right text-on-surface">
                    ${Math.round(l.dealValue || 0).toLocaleString()}
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        onClick={() => handleScoreLead(l)}
                        title="AI Score & Categorize"
                        className="p-1.5 border border-outline-variant/50 text-primary hover:bg-primary/10"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => openEdit(l)}
                        title="Edit Lead"
                        className="p-1.5 border border-outline-variant/50 text-on-surface-variant hover:text-on-surface"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setDeleteTarget(l)}
                        title="Delete Lead"
                        className="p-1.5 border border-outline-variant/50 text-error hover:bg-error/10"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      <Link
                        to={`/app/leads/${l.id}`}
                        className="px-2.5 py-1.5 bg-surface-high border border-outline-variant/60 text-on-surface hover:border-primary"
                      >
                        Dossier →
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Add/Edit Lead Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto">
          <form onSubmit={handleSave} className="w-full max-w-xl bg-surface-container border border-outline-variant/60 p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-outline-variant/30 pb-3">
              <h2 className="font-display text-xl font-bold">{editingLead ? `Edit ${editingLead.company}` : 'Add New Lead'}</h2>
              <button type="button" onClick={() => setModalOpen(false)} className="text-outline hover:text-on-surface">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 text-xs font-mono">
              <label className="space-y-1">
                <span className="text-outline uppercase">Contact Name *</span>
                <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 bg-surface-low border border-outline-variant text-on-surface" />
              </label>
              <label className="space-y-1">
                <span className="text-outline uppercase">Company *</span>
                <input required value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} className="w-full px-3 py-2 bg-surface-low border border-outline-variant text-on-surface" />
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
                <span className="text-outline uppercase">Source</span>
                <input value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} className="w-full px-3 py-2 bg-surface-low border border-outline-variant text-on-surface" />
              </label>
              <label className="space-y-1">
                <span className="text-outline uppercase">Industry</span>
                <input value={form.industry} onChange={(e) => setForm({ ...form, industry: e.target.value })} className="w-full px-3 py-2 bg-surface-low border border-outline-variant text-on-surface" />
              </label>
              <label className="space-y-1">
                <span className="text-outline uppercase">Status</span>
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="w-full px-3 py-2 bg-surface-low border border-outline-variant text-on-surface">
                  {STATUSES.filter((s) => s !== 'ALL').map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-outline uppercase">Priority</span>
                <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className="w-full px-3 py-2 bg-surface-low border border-outline-variant text-on-surface">
                  {PRIORITIES.filter((p) => p !== 'ALL').map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="text-outline uppercase">Estimated Deal Value ($)</span>
                <input type="number" min="0" value={form.dealValue} onChange={(e) => setForm({ ...form, dealValue: Number(e.target.value) })} className="w-full px-3 py-2 bg-surface-low border border-outline-variant text-on-surface" />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="text-outline uppercase">Notes</span>
                <textarea rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full px-3 py-2 bg-surface-low border border-outline-variant text-on-surface" />
              </label>
            </div>

            {!editingLead && (
              <label className="flex items-center gap-2 text-xs font-mono text-on-surface-variant">
                <input type="checkbox" checked={form.autoScore} onChange={(e) => setForm({ ...form, autoScore: e.target.checked })} />
                Automatically score &amp; categorize lead with AI on creation
              </label>
            )}

            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 border border-outline-variant text-xs font-mono uppercase">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="px-5 py-2 bg-primary text-on-primary text-xs font-mono font-bold uppercase">
                {saving ? 'Saving...' : editingLead ? 'Save Changes' : 'Create Lead'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* CSV / XLSX Import Preview Modal */}
      {importOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto bg-surface-container border border-outline-variant/60 p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-outline-variant/40 pb-3">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-primary" />
                <h2 className="font-display text-xl font-bold">Import Leads (CSV / Excel Preview)</h2>
              </div>
              <button onClick={() => setImportOpen(false)} className="text-outline hover:text-on-surface">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 bg-surface-low border border-dashed border-outline-variant flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="text-xs font-mono text-on-surface-variant">
                Upload a <span className="text-primary">.csv</span> or <span className="text-primary">.xlsx</span> file (max 5MB). Columns auto-map and duplicates are flagged before import.
              </div>
              <input
                type="file"
                accept=".csv,.xlsx"
                onChange={(e) => handlePreviewUpload(e.target.files?.[0])}
                className="text-xs font-mono"
              />
            </div>

            {importing && <LoadingSkeleton rows={3} />}

            {previewData && !importing && (
              <div className="space-y-5">
                {/* Summary Bar */}
                <div className="grid grid-cols-3 gap-3 text-xs font-mono">
                  <div className="p-3 bg-success/10 border border-success/30 text-success">
                    VALID NEW LEADS: <strong>{previewData.summary.validCount}</strong>
                  </div>
                  <div className="p-3 bg-tertiary/10 border border-tertiary/30 text-tertiary">
                    DUPLICATES FLAGGED: <strong>{previewData.summary.duplicateCount}</strong>
                  </div>
                  <div className="p-3 bg-error/10 border border-error/30 text-error">
                    INVALID / MISSING FIELDS: <strong>{previewData.summary.errorCount}</strong>
                  </div>
                </div>

                {/* Column Mapping */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono font-bold uppercase text-outline">Column Mapping</span>
                    <button
                      type="button"
                      onClick={() => handlePreviewUpload(importFile, customMapping)}
                      className="text-xs font-mono text-primary hover:underline"
                    >
                      Re-validate with Updated Mapping
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                    {previewData.headers.map((h) => (
                      <div key={h} className="p-2 bg-surface-low border border-outline-variant/40 text-[11px] font-mono">
                        <div className="text-outline truncate mb-1">{h}</div>
                        <select
                          value={customMapping[h] || 'ignore'}
                          onChange={(e) => setCustomMapping((m) => ({ ...m, [h]: e.target.value }))}
                          className="w-full bg-surface-container border border-outline-variant px-1.5 py-1 text-on-surface"
                        >
                          {MAPPABLE_FIELDS.map((f) => (
                            <option key={f.value} value={f.value}>{f.label}</option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Row Preview */}
                <div className="max-h-64 overflow-y-auto border border-outline-variant/40">
                  <table className="w-full text-left text-xs font-mono border-collapse">
                    <thead className="bg-surface-low sticky top-0">
                      <tr className="border-b border-outline-variant/40 text-outline text-[10px]">
                        <th className="p-2.5">Row</th>
                        <th className="p-2.5">Name</th>
                        <th className="p-2.5">Company</th>
                        <th className="p-2.5">Email</th>
                        <th className="p-2.5">Validation / Duplicate Check</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant/25">
                      {previewData.rows.slice(0, 50).map((r) => (
                        <tr key={r.rowIndex} className={r.hasErrors ? 'bg-error/5' : r.isDuplicate ? 'bg-tertiary/5' : ''}>
                          <td className="p-2.5 text-outline">#{r.rowIndex + 1}</td>
                          <td className="p-2.5 text-on-surface">{r.mapped.name || '—'}</td>
                          <td className="p-2.5 text-on-surface">{r.mapped.company || '—'}</td>
                          <td className="p-2.5 text-on-surface-variant">{r.mapped.email || '—'}</td>
                          <td className="p-2.5">
                            {r.hasErrors ? (
                              <span className="inline-flex items-center gap-1 text-error">
                                <AlertTriangle className="w-3.5 h-3.5" /> {r.errors.join(', ')}
                              </span>
                            ) : r.isDuplicate ? (
                              <span className="inline-flex items-center gap-1 text-tertiary">
                                <AlertTriangle className="w-3.5 h-3.5" /> {r.duplicateMatch?.reason || 'Duplicate'}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-success">
                                <CheckCircle2 className="w-3.5 h-3.5" /> Ready
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-outline-variant/30">
                  <label className="flex items-center gap-2 text-xs font-mono text-on-surface-variant">
                    <input
                      type="checkbox"
                      checked={skipDuplicates}
                      onChange={(e) => setSkipDuplicates(e.target.checked)}
                    />
                    Skip duplicate leads (never overwrite existing records)
                  </label>
                  <div className="flex gap-3">
                    <button type="button" onClick={() => setImportOpen(false)} className="px-4 py-2 border border-outline-variant text-xs font-mono uppercase">
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmImport}
                      className="px-5 py-2 bg-primary text-on-primary text-xs font-mono font-bold uppercase"
                    >
                      Confirm Import
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Lead"
        message={`Are you sure you want to delete ${deleteTarget?.company} (${deleteTarget?.code})? Audit activity history will remain preserved.`}
        confirmLabel="Delete Lead"
        danger
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
