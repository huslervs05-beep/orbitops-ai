import React, { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Users,
  Sparkles,
  CheckCircle2,
  Clock,
  AlertTriangle,
  CheckSquare,
  RefreshCw,
  ArrowRight,
  MessageSquare,
  TrendingUp,
  History,
} from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { AiModeBanner, LoadingSkeleton, StatusBadge } from '../../components/ui/Common';

export default function DashboardPage() {
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshingAi, setRefreshingAi] = useState(false);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await api.get('/dashboard');
      setData(res);
    } catch (err) {
      showToast(err.message || 'Failed to load dashboard telemetry', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const regenerateInsights = async () => {
    setRefreshingAi(true);
    try {
      const res = await api.post('/ai/generate-insights', { period: 'overview' });
      setData((prev) => (prev ? { ...prev, insights: res.insights } : prev));
      showToast('AI operational insights refreshed from live database', 'success');
    } catch (err) {
      showToast(err.message || 'Failed to refresh AI insights', 'error');
    } finally {
      setRefreshingAi(false);
    }
  };

  if (loading) return <LoadingSkeleton rows={6} />;
  if (!data) return null;

  const { metrics, charts, recentLeads, upcomingFollowUps, recentActivity, insights, aiStatus } = data;
  const maxStage = Math.max(1, ...(charts?.leadConversion || []).map((c) => c.count));
  const totalFollowUpChart = Math.max(1, ...(charts?.followUpStatus || []).map((c) => c.count));
  const maxQueryCat = Math.max(1, ...(charts?.queryOverview || []).map((c) => c.count));

  const kpiCards = [
    { label: 'TOTAL LEADS', value: metrics.totalLeads, sub: `$${Math.round(metrics.totalPipelineValue).toLocaleString()} pipeline`, icon: Users, tone: 'text-primary' },
    { label: 'NEW LEADS', value: metrics.newLeads, sub: `${metrics.qualifiedLeads} qualified`, icon: TrendingUp, tone: 'text-primary' },
    { label: 'CONVERTED', value: metrics.convertedLeads, sub: `${metrics.conversionRate}% conv · ${metrics.lostLeads} lost`, icon: CheckCircle2, tone: 'text-success' },
    { label: 'PENDING FOLLOW-UPS', value: metrics.pendingFollowUps, sub: `${metrics.overdueFollowUps} overdue`, icon: Clock, tone: metrics.overdueFollowUps > 0 ? 'text-error' : 'text-secondary' },
    { label: 'CUSTOMER QUERIES', value: metrics.totalQueries, sub: `${metrics.highPriorityQueries} high-priority`, icon: MessageSquare, tone: metrics.highPriorityQueries > 0 ? 'text-error' : 'text-primary' },
    { label: 'PENDING APPROVALS', value: metrics.pendingApprovals, sub: 'Human sign-off gate', icon: CheckSquare, tone: 'text-tertiary' },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-mono text-primary uppercase tracking-widest mb-1">
            <span className="w-2 h-2 bg-primary animate-ping" />
            <span>
              AUTONOMOUS TELEMETRY / {aiStatus?.mode === 'live-gemini' ? 'GEMINI AI LIVE' : 'DEMO FALLBACK MODE'}
            </span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-on-surface tracking-tight">
            Operations Control Center
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={regenerateInsights}
            disabled={refreshingAi}
            className="px-4 py-2.5 bg-surface-container border border-outline-variant/60 hover:border-primary text-xs font-mono uppercase tracking-wider inline-flex items-center gap-2 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshingAi ? 'animate-spin' : ''}`} />
            {refreshingAi ? 'Analyzing...' : 'Refresh AI Insights'}
          </button>
          <Link
            to="/app/approvals"
            className="px-4 py-2.5 bg-primary text-on-primary text-xs font-mono font-bold uppercase tracking-wider inline-flex items-center gap-2 hover:brightness-110"
          >
            <CheckSquare className="w-3.5 h-3.5" /> Review Approvals ({metrics.pendingApprovals})
          </Link>
        </div>
      </div>

      {/* 6 Bento KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {kpiCards.map((c) => {
          const Icon = c.icon;
          return (
            <div
              key={c.label}
              className="bg-surface-container border border-outline-variant/45 p-5 flex flex-col justify-between hover:bg-surface-high/60 transition-colors"
            >
              <div className="flex items-center justify-between mb-4">
                <span className="text-[10px] font-mono font-bold text-outline tracking-wider">{c.label}</span>
                <Icon className={`w-4 h-4 ${c.tone}`} />
              </div>
              <div>
                <div className="font-display text-3xl font-bold text-on-surface">{c.value}</div>
                <div className={`text-[11px] font-mono mt-1 ${c.tone}`}>{c.sub}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* AI Insights + Lead Conversion Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-surface-container border border-outline-variant/50 p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-[11px] font-mono text-primary font-bold uppercase tracking-wider">
                <Sparkles className="w-4 h-4" /> OrbitOps AI Intelligence
              </div>
              <span className="text-[10px] font-mono text-outline">{insights?.modelUsed || 'telemetry'}</span>
            </div>

            <AiModeBanner
              isFallback={insights?.isFallback}
              modelUsed={insights?.modelUsed}
              notice={insights?.notice}
            />

            <h2 className="font-display text-xl font-bold text-on-surface">
              {insights?.headline || 'Smart Operational Recommendations'}
            </h2>
            <p className="text-xs font-mono text-on-surface-variant leading-relaxed">
              {insights?.summary}
            </p>

            <div className="space-y-2.5">
              {(insights?.recommendations || []).slice(0, 3).map((rec, i) => (
                <div key={i} className="p-3.5 bg-surface-high border border-outline-variant/40">
                  <div className="text-xs font-mono font-bold text-on-surface">{rec.title}</div>
                  <div className="text-[11px] font-mono text-outline mt-0.5">{rec.impact}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-outline-variant/30 flex items-center justify-between">
            <span className="text-[10px] font-mono text-outline uppercase">
              Qualified: {metrics.qualifiedLeads} · Lost: {metrics.lostLeads}
            </span>
            <Link to="/app/reports" className="text-xs font-mono text-primary hover:underline inline-flex items-center gap-1">
              Full Reports <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Performance Charts */}
        <div className="lg:col-span-7 bg-surface-container border border-outline-variant/50 p-6 flex flex-col justify-between gap-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-xl font-bold text-on-surface">Lead Conversion Pipeline</h2>
              <p className="text-[11px] font-mono text-outline">Live distribution across all 6 stages</p>
            </div>
            <span className="px-2.5 py-1 bg-primary/10 border border-primary/30 text-primary text-xs font-mono font-bold">
              {metrics.conversionRate}% WIN RATE
            </span>
          </div>

          <div className="grid grid-cols-6 gap-3 items-end h-52 pt-6 px-3 pb-2 bg-surface-high/40 border border-outline-variant/30">
            {(charts?.leadConversion || []).map((st) => {
              const pct = Math.max(8, Math.round((st.count / maxStage) * 100));
              const highlight = st.key === 'CONVERTED';
              return (
                <div key={st.key} className="flex flex-col items-center justify-end h-full gap-1.5">
                  <span className="text-xs font-mono font-bold text-on-surface">{st.count}</span>
                  <div
                    style={{ height: `${pct}%` }}
                    className={`w-full transition-all duration-500 ${
                      highlight
                        ? 'bg-primary shadow-[0_0_16px_rgba(0,240,255,0.3)]'
                        : st.key === 'LOST'
                        ? 'bg-error/50'
                        : 'bg-secondary/60 hover:bg-primary/80'
                    }`}
                  />
                  <span className="text-[10px] font-mono text-outline uppercase truncate max-w-full">
                    {st.label}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Secondary Charts Row: Follow-up Status + Query Overview */}
          <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-outline-variant/30">
            <div className="space-y-2.5">
              <div className="text-[11px] font-mono font-bold text-outline uppercase">Follow-up Status</div>
              {(charts?.followUpStatus || []).map((item) => (
                <div key={item.label} className="space-y-1">
                  <div className="flex justify-between text-[11px] font-mono">
                    <span className="text-on-surface-variant">{item.label}</span>
                    <span className="font-bold text-on-surface">{item.count}</span>
                  </div>
                  <div className="h-2 bg-surface-high">
                    <div
                      style={{ width: `${Math.round((item.count / totalFollowUpChart) * 100)}%` }}
                      className={`h-full ${
                        item.tone === 'error' ? 'bg-error' : item.tone === 'success' ? 'bg-success' : 'bg-primary'
                      }`}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-2.5">
              <div className="text-[11px] font-mono font-bold text-outline uppercase">Query Overview</div>
              {(charts?.queryOverview || []).length === 0 ? (
                <p className="text-xs font-mono text-outline">No customer queries logged yet.</p>
              ) : (
                charts.queryOverview.slice(0, 4).map((q) => (
                  <div key={q.category} className="space-y-1">
                    <div className="flex justify-between text-[11px] font-mono">
                      <span className="text-on-surface-variant">{q.category}</span>
                      <span className="font-bold text-on-surface">{q.count}</span>
                    </div>
                    <div className="h-2 bg-surface-high">
                      <div
                        style={{ width: `${Math.round((q.count / maxQueryCat) * 100)}%` }}
                        className="h-full bg-secondary"
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Grid: Recent Leads + Upcoming Follow-ups + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-surface-container border border-outline-variant/50 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-bold text-on-surface">Recent Leads</h2>
              <p className="text-[11px] font-mono text-outline">Latest PostgreSQL records</p>
            </div>
            <Link to="/app/leads" className="text-xs font-mono text-primary hover:underline">
              View All →
            </Link>
          </div>
          <div className="divide-y divide-outline-variant/30">
            {recentLeads.length === 0 ? (
              <p className="text-xs font-mono text-outline py-6 text-center">No leads yet.</p>
            ) : (
              recentLeads.map((l) => (
                <button
                  key={l.id}
                  onClick={() => navigate(`/app/leads/${l.id}`)}
                  className="w-full py-3 flex items-center justify-between text-left hover:bg-surface-high/50 px-2 transition-colors"
                >
                  <div>
                    <div className="text-sm font-bold text-on-surface">{l.company}</div>
                    <div className="text-[11px] font-mono text-outline">
                      {l.code} · {l.name}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-mono text-primary font-bold">{l.leadScore}/100</span>
                    <StatusBadge value={l.status} />
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        <div className="lg:col-span-4 bg-surface-container border border-outline-variant/50 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-bold text-on-surface">Upcoming Follow-ups</h2>
              <p className="text-[11px] font-mono text-outline">Pending cadence tasks</p>
            </div>
            <Link to="/app/follow-ups" className="text-xs font-mono text-primary hover:underline">
              Manage →
            </Link>
          </div>
          <div className="space-y-3">
            {upcomingFollowUps.length === 0 ? (
              <p className="text-xs font-mono text-outline py-6 text-center">No pending follow-ups.</p>
            ) : (
              upcomingFollowUps.map((f) => {
                const overdue = new Date(f.dueDate) < new Date();
                return (
                  <div
                    key={f.id}
                    className={`p-3.5 bg-surface-high border ${
                      overdue ? 'border-error/50' : 'border-outline-variant/40'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono mb-1">
                      <span className="font-bold text-on-surface">{f.lead?.company}</span>
                      <span className={overdue ? 'text-error font-bold' : 'text-outline'}>
                        {overdue ? 'OVERDUE' : new Date(f.dueDate).toLocaleDateString()}
                      </span>
                    </div>
                    <div className="text-xs text-on-surface-variant truncate">{f.title}</div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="lg:col-span-3 bg-surface-container border border-outline-variant/50 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-on-surface flex items-center gap-2">
              <History className="w-4 h-4 text-primary" /> Activity
            </h2>
            <Link to="/app/activity" className="text-xs font-mono text-primary hover:underline">
              Log →
            </Link>
          </div>
          <div className="space-y-3">
            {recentActivity.slice(0, 5).map((a) => (
              <div key={a.id} className="text-xs font-mono border-l-2 border-primary/40 pl-3 py-0.5">
                <div className="text-on-surface line-clamp-2">{a.description}</div>
                <div className="text-[10px] text-outline mt-0.5">
                  {a.category} · {new Date(a.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
