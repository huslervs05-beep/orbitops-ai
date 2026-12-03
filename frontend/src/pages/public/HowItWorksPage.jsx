import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import PublicNav from '../../components/layout/PublicNav';

const PIPELINE_STEPS = [
  { step: '01', title: 'Business Data Ingestion', detail: 'Import leads via CSV/XLSX with automatic column mapping, validation, and duplicate detection, or log customer queries directly.' },
  { step: '02', title: 'AI Analysis (FastAPI + Gemini)', detail: 'Structured JSON AI evaluates lead fit (0–100), classifies support tickets across 8 categories, and detects urgency/sentiment.' },
  { step: '03', title: 'Smart Recommendations', detail: 'AI proposes optimal follow-up dates, drafts personalized outreach, and surfaces operational bottlenecks on your Dashboard.' },
  { step: '04', title: 'Human Approval Gate', detail: 'No external message leaves the platform autonomously. Every AI draft enters the Approval Queue for operator review and editing.' },
  { step: '05', title: 'Authorized Action Execution', detail: 'Approving an item updates linked follow-up/query records and dispatches optional n8n webhook automations.' },
  { step: '06', title: 'Activity Tracking & Insights', detail: 'Every mutation writes to the PostgreSQL Activity Log and recalculates live Dashboard & Weekly/Monthly Business Reports.' },
];

export default function HowItWorksPage() {
  return (
    <div className="min-h-screen bg-surface text-on-surface cyber-grid">
      <PublicNav />
      <main className="max-w-5xl mx-auto px-6 pt-32 pb-20 space-y-12">
        <div className="space-y-4">
          <div className="text-xs font-mono text-primary uppercase tracking-widest font-bold">
            CLOSED-LOOP ARCHITECTURE
          </div>
          <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight">
            How OrbitOps AI Turns Raw Ops Into Controlled Growth
          </h1>
          <p className="text-on-surface-variant text-base max-w-2xl">
            Business Data → AI Analysis → Smart Recommendations → Human Approval → Action Execution → Activity Tracking → Business Insights.
          </p>
        </div>

        <div className="space-y-4">
          {PIPELINE_STEPS.map((s) => (
            <div key={s.step} className="bg-surface-container border border-outline-variant/50 p-6 flex flex-col sm:flex-row gap-4 sm:items-center">
              <div className="w-12 h-12 bg-primary/10 border border-primary/40 text-primary font-mono font-bold flex items-center justify-center shrink-0">
                {s.step}
              </div>
              <div className="space-y-1">
                <h2 className="font-display text-xl font-bold text-on-surface">{s.title}</h2>
                <p className="text-xs font-mono text-on-surface-variant leading-relaxed">{s.detail}</p>
              </div>
            </div>
          ))}
        </div>

        <Link
          to="/login"
          className="px-6 py-3.5 bg-primary text-on-primary text-xs font-mono font-bold uppercase tracking-wider inline-flex items-center gap-2"
        >
          Try the Live Control Center <ArrowRight className="w-4 h-4" />
        </Link>
      </main>
    </div>
  );
}
