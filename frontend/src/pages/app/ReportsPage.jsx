import React, { useEffect, useState, useCallback } from 'react';
import { Download, Sparkles, Calendar } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { AiModeBanner, LoadingSkeleton } from '../../components/ui/Common';

const PERIODS = [
  { key: 'daily', label: 'Daily (24H)' },
  { key: 'weekly', label: 'Weekly (7D)' },
  { key: 'monthly', label: 'Monthly (30D)' },
  { key: 'overview', label: 'All Time' },
];

export default function ReportsPage() {
  const { showToast } = useToast();
  const [period, setPeriod] = useState('weekly');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ period });
      if (startDate) qs.set('startDate', new Date(startDate).toISOString());
      if (endDate) qs.set('endDate', new Date(endDate).toISOString());
      const endpoint =
        period === 'weekly' && !startDate && !endDate
          ? '/reports/weekly'
          : period === 'monthly' && !startDate && !endDate
          ? '/reports/monthly'
          : `/reports/overview?${qs}`;
      const res = await api.get(endpoint);
      setReport(res);
    } catch (err) {
      showToast(err.message || 'Failed to generate report', 'error');
    } finally {
      setLoading(false);
    }
  }, [period, startDate, endDate, showToast]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const handleExport = async () => {
    try {
      const qs = new URLSearchParams({ period });
      if (startDate) qs.set('startDate', new Date(startDate).toISOString());
      if (endDate) qs.set('endDate', new Date(endDate).toISOString());
      await api.downloadCsv(`/reports/export?${qs}`, `orbitops-${period}-report.csv`);
      showToast('Report exported to CSV & logged in Activity Log', 'success');
    } catch (err) {
      showToast(err.message || 'Export failed', 'error');
    }
  };

  if (loading && !report) return <LoadingSkeleton rows={6} />;

  const m = report?.metrics || {};
  const aiSummary = report?.aiSummary || {};
  const aiInsights = report?.aiInsights || {};

  const metricRows = [
    ['Total Leads', m.totalLeads],
    ['New Leads', m.newLeads],
    ['Qualified Leads', m.qualifiedLeads],
    ['Converted Leads', m.convertedLeads],
    ['Lost Leads', m.lostLeads],
    ['Conversion Rate', `${m.conversionRate}%`],
    ['Pipeline Value', `$${Math.round(m.totalPipelineValue || 0).toLocaleString()}`],
    ['Pending Follow-ups', m.pendingFollowUps],
    ['Completed Follow-ups', m.completedFollowUps],
    ['Overdue Follow-ups', m.overdueFollowUps],
    ['Total Customer Queries', m.totalQueries],
    ['Resolved Queries', m.resolvedQueries],
    ['High-Priority Queries', m.highPriorityQueries],
    ['Business Activity Events', m.activityEvents],
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="text-[11px] font-mono text-primary uppercase tracking-widest mb-1">
            MODULE 07 · AUTOMATED BUSINESS REPORTS
          </div>
          <h1 className="font-display text-3xl font-bold text-on-surface">Performance Reports</h1>
        </div>
        <button
          onClick={handleExport}
          className="px-4 py-2.5 bg-primary text-on-primary text-xs font-mono font-bold uppercase tracking-wider inline-flex items-center gap-2"
        >
          <Download className="w-4 h-4" /> Export CSV Report
        </button>
      </div>

      {/* Period & Date Filters */}
      <div className="bg-surface-container border border-outline-variant/50 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          {PERIODS.map((p) => (
            <button
              key={p.key}
              onClick={() => {
                setPeriod(p.key);
                setStartDate('');
                setEndDate('');
              }}
              className={`px-3.5 py-2 text-xs font-mono uppercase border ${
                period === p.key && !startDate
                  ? 'bg-primary text-on-primary border-primary font-bold'
                  : 'bg-surface-low text-on-surface-variant border-outline-variant hover:border-primary'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          <Calendar className="w-4 h-4 text-outline" />
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            aria-label="Start date"
            className="px-2.5 py-1.5 bg-surface-low border border-outline-variant text-on-surface"
          />
          <span className="text-outline">to</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            aria-label="End date"
            className="px-2.5 py-1.5 bg-surface-low border border-outline-variant text-on-surface"
          />
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Factual Database Metrics */}
          <div className="lg:col-span-6 bg-surface-container border border-outline-variant/50 p-6 space-y-4">
            <div>
              <h2 className="font-display text-xl font-bold text-on-surface">Database Operational Metrics</h2>
              <p className="text-[11px] font-mono text-outline">Computed directly from PostgreSQL records</p>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              {metricRows.map(([label, val]) => (
                <div key={label} className="p-3.5 bg-surface-low border border-outline-variant/40 flex items-center justify-between">
                  <span className="text-xs font-mono text-on-surface-variant">{label}</span>
                  <span className="text-sm font-mono font-bold text-primary">{val ?? 0}</span>
                </div>
              ))}
            </div>
          </div>

          {/* AI Executive Summary & Insights */}
          <div className="lg:col-span-6 bg-surface-container border border-outline-variant/50 p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-on-surface flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-primary" /> AI Business Insights
              </h2>
            </div>

            <AiModeBanner
              isFallback={aiSummary.isFallback}
              modelUsed={aiSummary.modelUsed}
              notice={aiSummary.notice}
            />

            <div className="p-4 bg-surface-low border border-outline-variant/40 text-xs font-mono text-on-surface leading-relaxed">
              {aiSummary.executiveSummary}
            </div>

            <div className="space-y-3 text-xs font-mono">
              <div>
                <div className="text-[10px] font-bold text-primary uppercase mb-1">Business Trends</div>
                {(aiInsights.trends || []).map((t, i) => (
                  <div key={i} className="text-on-surface-variant">• {t}</div>
                ))}
              </div>
              <div>
                <div className="text-[10px] font-bold text-error uppercase mb-1">Operational Problems / Risks</div>
                {(aiInsights.operationalIssues || aiSummary.risks || []).map((r, i) => (
                  <div key={i} className="text-on-surface-variant">• {r}</div>
                ))}
              </div>
              <div>
                <div className="text-[10px] font-bold text-tertiary uppercase mb-1">Missed Opportunities</div>
                {(aiInsights.missedOpportunities || []).map((o, i) => (
                  <div key={i} className="text-on-surface-variant">• {o}</div>
                ))}
              </div>
              <div>
                <div className="text-[10px] font-bold text-success uppercase mb-1">Suggested Improvements</div>
                {(aiInsights.recommendations || []).map((rec, i) => (
                  <div key={i} className="p-2.5 bg-surface-high border border-outline-variant/40 mt-1">
                    <div className="font-bold text-on-surface">{rec.title}</div>
                    <div className="text-outline">{rec.impact}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
