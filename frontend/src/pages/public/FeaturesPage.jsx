import React from 'react';
import { Link } from 'react-router-dom';
import {
  Shield,
  LayoutDashboard,
  Users,
  FileText,
  Clock,
  MessageSquare,
  BarChart3,
  CheckSquare,
  History,
  ArrowRight,
} from 'lucide-react';
import PublicNav from '../../components/layout/PublicNav';

const MODULES = [
  { num: '01', name: 'Authentication & Security', icon: Shield, desc: 'JWT sessions, bcrypt password hashing, strict Zod validation, and user-scoped data isolation.' },
  { num: '02', name: 'Centralized Dashboard', icon: LayoutDashboard, desc: 'Live KPIs, lead conversion funnel, follow-up status, query telemetry, and AI-generated operational insights.' },
  { num: '03', name: 'AI Lead Management', icon: Users, desc: 'Full CRM CRUD, CSV/Excel auto-mapping import preview, duplicate detection, and AI scoring (0–100).' },
  { num: '04', name: 'Lead Detail Dossier', icon: FileText, desc: 'Complete account dossier, editable notes/status, follow-up schedule, activity timeline, and AI recommendations.' },
  { num: '05', name: 'Smart Follow-up Agent', icon: Clock, desc: 'Overdue, Today & Upcoming buckets, rescheduling, AI draft generation, and mandatory Approval Queue routing.' },
  { num: '06', name: 'AI Customer Query Inbox', icon: MessageSquare, desc: '8 categories, 5 statuses, AI urgency/sentiment triage, and editable response drafts routed through approvals.' },
  { num: '07', name: 'Automated Business Reports', icon: BarChart3, desc: 'Daily, weekly, and monthly metrics from PostgreSQL with date filters, CSV export, and AI trend summaries.' },
  { num: '08', name: 'Human-in-the-Loop Approvals', icon: CheckSquare, desc: 'Centralized review, edit, approve, or reject gate with automated action execution and n8n webhook dispatch.' },
  { num: '09', name: 'Unified Activity Log', icon: History, desc: 'Immutable audit trail of logins, lead changes, AI recommendations, approval decisions, and report exports.' },
];

export default function FeaturesPage() {
  return (
    <div className="min-h-screen bg-surface text-on-surface cyber-grid">
      <PublicNav />
      <main className="max-w-7xl mx-auto px-6 pt-32 pb-20 space-y-12">
        <div className="max-w-3xl space-y-4">
          <div className="text-xs font-mono text-primary uppercase tracking-widest font-bold">
            PLATFORM ARCHITECTURE · 9 MODULES
          </div>
          <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight">
            Every operational workflow, unified on one database.
          </h1>
          <p className="text-on-surface-variant text-base">
            OrbitOps AI eliminates fragmented SaaS sprawl by connecting CRM, follow-ups, support triage,
            human approvals, and executive analytics in real time.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {MODULES.map((m) => {
            const Icon = m.icon;
            return (
              <div
                key={m.num}
                className="bg-surface-container border border-outline-variant/50 p-6 flex flex-col justify-between gap-4 hover:border-primary/60 transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono text-primary font-bold">MODULE {m.num}</span>
                    <Icon className="w-5 h-5 text-secondary" />
                  </div>
                  <h2 className="font-display text-xl font-bold text-on-surface">{m.name}</h2>
                  <p className="text-xs font-mono text-on-surface-variant leading-relaxed">{m.desc}</p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="pt-4">
          <Link
            to="/register"
            className="px-6 py-3.5 bg-primary text-on-primary text-xs font-mono font-bold uppercase tracking-wider inline-flex items-center gap-2"
          >
            Start Using OrbitOps AI <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </main>
    </div>
  );
}
