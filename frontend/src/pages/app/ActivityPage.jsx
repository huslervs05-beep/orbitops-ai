import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { History, Search } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { EmptyState, LoadingSkeleton } from '../../components/ui/Common';

const CATEGORIES = ['ALL', 'Auth', 'Lead', 'Follow-up', 'Query', 'Approval', 'AI', 'Report', 'Settings'];

export default function ActivityPage() {
  const { showToast } = useToast();
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('ALL');
  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');

  const loadActivities = useCallback(async () => {
    try {
      const qs = new URLSearchParams({ category, search, limit: '100' });
      if (startDate) qs.set('startDate', new Date(startDate).toISOString());
      const res = await api.get(`/activity?${qs}`);
      setActivities(res.activities || []);
    } catch (err) {
      showToast(err.message || 'Failed to load activity log', 'error');
    } finally {
      setLoading(false);
    }
  }, [category, search, startDate, showToast]);

  useEffect(() => {
    const t = setTimeout(loadActivities, 180);
    return () => clearTimeout(t);
  }, [loadActivities]);

  return (
    <div className="space-y-6">
      <div>
        <div className="text-[11px] font-mono text-primary uppercase tracking-widest mb-1">
          MODULE 09 · AUDIT STREAM
        </div>
        <h1 className="font-display text-3xl font-bold text-on-surface">Activity Log</h1>
      </div>

      {/* Filters */}
      <div className="bg-surface-container border border-outline-variant/50 p-4 flex flex-col lg:flex-row gap-4 justify-between">
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              onClick={() => setCategory(c)}
              className={`px-3 py-1.5 text-xs font-mono uppercase border ${
                category === c
                  ? 'bg-primary text-on-primary border-primary font-bold'
                  : 'bg-surface-low text-on-surface-variant border-outline-variant hover:border-primary'
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-3 items-center">
          <div className="flex items-center bg-surface-low border border-outline-variant px-3 py-1.5">
            <Search className="w-3.5 h-3.5 text-outline mr-2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search audit events..."
              className="bg-transparent border-none outline-none text-xs font-mono text-on-surface"
            />
          </div>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            aria-label="Filter from date"
            className="px-2.5 py-1.5 bg-surface-low border border-outline-variant text-xs font-mono text-on-surface"
          />
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton rows={6} />
      ) : activities.length === 0 ? (
        <EmptyState
          icon={History}
          title="No activity events found"
          description="Every login, lead change, follow-up, approval decision, and report export is logged here."
        />
      ) : (
        <div className="bg-surface-container border border-outline-variant/50 divide-y divide-outline-variant/30">
          {activities.map((a) => (
            <div key={a.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-surface-high/40">
              <div className="flex items-start gap-3">
                <span className="w-2 h-2 bg-primary mt-1.5 shrink-0" />
                <div className="space-y-1">
                  <div className="text-sm text-on-surface">{a.description}</div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-outline">
                    <span className="text-primary font-bold">{a.actionType}</span>
                    <span>· {a.category}</span>
                    <span>· Operator: {a.user?.name || 'System'}</span>
                    {a.leadId && (
                      <Link to={`/app/leads/${a.leadId}`} className="text-secondary hover:underline">
                        · {a.lead?.company || a.entityLabel}
                      </Link>
                    )}
                  </div>
                </div>
              </div>
              <div className="text-[11px] font-mono text-outline shrink-0">
                {new Date(a.createdAt).toLocaleString()}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
