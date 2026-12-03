import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ArrowRight,
  Layers,
  AlertTriangle,
  Cpu,
  Network,
  Sparkles,
  ShieldCheck,
  BarChart3,
  Rocket,
} from 'lucide-react';
import PublicNav from '../../components/layout/PublicNav';
import OrbitCoreCanvas from '../../components/three/OrbitCoreCanvas';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';

gsap.registerPlugin(ScrollTrigger);

const CHAPTERS = [
  {
    num: '01',
    eyebrow: '01 · OPERATIONS CHAOS',
    title: 'Your business shouldn’t run on scattered spreadsheets and luck.',
    description:
      'Duplicate CSV files, forgotten follow-up reminders, and unanswered customer billing emails silently drain revenue every week.',
    icon: AlertTriangle,
    cards: [
      { tag: 'CSV_DRIFT', title: 'Floating Spreadsheets', body: 'Leads_Final_v9.csv out of sync across three folders with silent duplicates.' },
      { tag: '48H_SILENCE', title: 'Missed Follow-ups', body: 'High-intent prospects cooling off in unread inbox threads and sticky notes.' },
      { tag: 'UNROUTED', title: 'Buried Queries', body: 'Urgent payment and technical tickets waiting hours for manual triage.' },
    ],
  },
  {
    num: '02',
    eyebrow: '02 · DISCONNECTED TOOLS',
    title: 'Nine disconnected apps create nine blind spots.',
    description:
      'When your CRM doesn’t talk to your support inbox, follow-up calendar, or executive reports, operators waste hours copying context.',
    icon: Layers,
    cards: [
      { tag: 'SILO_01', title: 'Fragmented Context', body: 'Sales doesn’t see open technical tickets before sending renewal proposals.' },
      { tag: 'SILO_02', title: 'Manual Reporting', body: 'Friday afternoon spreadsheet pivoting produces stale numbers.' },
      { tag: 'SILO_03', title: 'Zero Audit Trail', body: 'No unified log of who approved discounts, replies, or status shifts.' },
    ],
  },
  {
    num: '03',
    eyebrow: '03 · INTRODUCING ORBITOPS AI',
    title: 'One Platform. Smarter Business. Automated Growth.',
    description:
      'OrbitOps AI unifies leads, follow-ups, customer support, human approvals, reporting, and audit telemetry on one PostgreSQL backbone.',
    icon: Cpu,
    stats: [
      { value: '9', label: 'Interconnected Modules' },
      { value: '100%', label: 'Shared PostgreSQL Graph' },
      { value: '0', label: 'Unapproved External Sends' },
    ],
  },
  {
    num: '04',
    eyebrow: '04 · CONNECTED ECOSYSTEM',
    title: 'Every lead, follow-up, and query shares live context.',
    description:
      'Upload a CSV, score leads with Gemini AI, generate context-aware follow-ups, triage customer queries, and watch reports update automatically.',
    icon: Network,
    flow: ['Business Data', 'AI Analysis', 'Smart Recommendations', 'Human Approval', 'Action Execution', 'Activity Log', 'Insights'],
  },
  {
    num: '05',
    eyebrow: '05 · AI AUTOMATION',
    title: 'Gemini intelligence that drafts, scores, and prioritizes.',
    description:
      'Structured JSON AI pipelines score incoming leads, detect CSV duplicates, classify query urgency, and draft personalized communications.',
    icon: Sparkles,
    cards: [
      { tag: 'SCORE_ENGINE', title: 'AI Lead Scoring', body: 'Evaluates fit, deal value, and notes into 0–100 priority scores.' },
      { tag: 'CADENCE_AI', title: 'Smart Follow-up Agent', body: 'Recommends optimal next contact dates and writes context-rich drafts.' },
      { tag: 'TRIAGE_AI', title: 'Query Classifier', body: 'Tags Payment, Technical, Refund, Delivery & Account tickets with urgency.' },
    ],
  },
  {
    num: '06',
    eyebrow: '06 · HUMAN-IN-THE-LOOP APPROVAL',
    title: 'AI proposes. You approve. Zero rogue actions.',
    description:
      'Every AI-generated follow-up message and customer reply enters the centralized Approval Queue for review, editing, and one-click sign-off.',
    icon: ShieldCheck,
    approvalPreview: {
      code: 'APR-901',
      entity: 'Kestrel Aerospace · LD-1042',
      summary: 'AI drafted SLA & 12% enterprise discount follow-up based on overdue reminder FU-201.',
    },
  },
  {
    num: '07',
    eyebrow: '07 · BUSINESS INTELLIGENCE',
    title: 'Real-time executive reports from live database truth.',
    description:
      'Daily, weekly, and monthly analytics computed straight from PostgreSQL—paired with AI-explained trends, risks, and CSV export.',
    icon: BarChart3,
    cards: [
      { tag: 'LIVE_KPI', title: 'Zero Hardcoded Metrics', body: 'Conversion rates, overdue counts, and query SLAs update instantaneously.' },
      { tag: 'AI_BRIEFS', title: 'Executive Summaries', body: 'Clear distinction between factual database figures and AI recommendations.' },
      { tag: 'AUDIT_LOG', title: 'Full Traceability', body: 'Every login, lead edit, approval decision, and export permanently recorded.' },
    ],
  },
];

export default function HomePage() {
  const { theme } = useTheme();
  const { user } = useAuth();
  const containerRef = useRef(null);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [activeChapter, setActiveChapter] = useState(0);

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const onScroll = () => {
      const docHeight = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      setScrollProgress(Math.min(1, Math.max(0, window.scrollY / docHeight)));
    };
    window.addEventListener('scroll', onScroll, { passive: true });

    const ctx = gsap.context(() => {
      if (prefersReduced) return;

      gsap.utils.toArray('.story-section').forEach((sec, idx) => {
        ScrollTrigger.create({
          trigger: sec,
          start: 'top 55%',
          end: 'bottom 45%',
          onEnter: () => setActiveChapter(idx + 1),
          onEnterBack: () => setActiveChapter(idx + 1),
        });

        gsap.fromTo(
          sec.querySelectorAll('.reveal-item'),
          { y: 28, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.7,
            stagger: 0.08,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: sec,
              start: 'top 78%',
              once: true,
            },
          }
        );
      });
    }, containerRef);

    return () => {
      window.removeEventListener('scroll', onScroll);
      ctx.revert();
    };
  }, []);

  return (
    <div ref={containerRef} className="min-h-screen bg-surface text-on-surface relative overflow-x-hidden">
      <PublicNav />

      {/* Fixed 3D Cinematic Core Background */}
      <div className="fixed inset-0 z-0 pointer-events-none opacity-85">
        <OrbitCoreCanvas scrollProgress={scrollProgress} theme={theme} />
      </div>

      {/* Scroll Chapter Telemetry HUD */}
      <div className="hidden lg:flex fixed right-6 top-1/2 -translate-y-1/2 z-30 flex-col gap-2 glass-panel p-2.5">
        {['00', ...CHAPTERS.map((c) => c.num), '08'].map((num, idx) => (
          <a
            key={num}
            href={`#chapter-${idx}`}
            className={`text-[10px] font-mono px-1.5 py-0.5 transition-colors ${
              activeChapter === idx ? 'bg-primary text-on-primary font-bold' : 'text-outline hover:text-on-surface'
            }`}
          >
            {num}
          </a>
        ))}
      </div>

      {/* HERO SECTION */}
      <section id="chapter-0" className="relative z-10 min-h-screen flex items-center px-6 pt-28 pb-16">
        <div className="max-w-7xl mx-auto w-full grid lg:grid-cols-12 gap-10 items-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
            className="lg:col-span-7 space-y-6 glass-panel p-8 sm:p-10"
          >
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-primary/10 border border-primary/40 text-primary text-[11px] font-mono uppercase tracking-widest">
              <span className="w-2 h-2 bg-primary animate-ping" />
              AUTONOMOUS BUSINESS OPERATIONS CONTROL CENTER
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.06] text-on-surface">
              One Platform. Smarter Business.{' '}
              <span className="text-primary">Automated Growth.</span>
            </h1>

            <p className="text-base sm:text-lg text-on-surface-variant max-w-2xl leading-relaxed">
              OrbitOps AI connects your leads, smart follow-ups, customer queries, human approvals,
              and live business reports into one intelligent operating system powered by Gemini AI
              and PostgreSQL.
            </p>

            <div className="flex flex-wrap gap-4 pt-2">
              <Link
                to={user ? '/app/dashboard' : '/register'}
                className="px-6 py-3.5 bg-primary text-on-primary text-xs font-mono font-bold uppercase tracking-wider inline-flex items-center gap-2 hover:brightness-110 transition-all"
              >
                {user ? 'Open Control Center' : 'Launch Free Workspace'} <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/how-it-works"
                className="px-6 py-3.5 border border-outline-variant bg-surface-container/80 text-on-surface text-xs font-mono uppercase tracking-wider hover:border-primary transition-all"
              >
                See How It Works
              </Link>
            </div>

            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-outline-variant/40 text-xs font-mono">
              <div>
                <div className="text-primary font-bold text-lg">9 MODULES</div>
                <div className="text-outline text-[11px]">Unified Database</div>
              </div>
              <div>
                <div className="text-secondary font-bold text-lg">GEMINI AI</div>
                <div className="text-outline text-[11px]">Structured Scoring</div>
              </div>
              <div>
                <div className="text-tertiary font-bold text-lg">HUMAN GATE</div>
                <div className="text-outline text-[11px]">Approval Queue</div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* SCROLL STORYTELLING CHAPTERS 01-07 */}
      {CHAPTERS.map((ch, idx) => {
        const Icon = ch.icon;
        return (
          <section
            key={ch.num}
            id={`chapter-${idx + 1}`}
            className="story-section relative z-10 min-h-[82vh] flex items-center px-6 py-20"
          >
            <div className="max-w-7xl mx-auto w-full">
              <div className="glass-panel p-8 sm:p-12 space-y-8">
                <div className="reveal-item flex items-center gap-3">
                  <div className="w-9 h-9 bg-primary/10 border border-primary/40 flex items-center justify-center text-primary">
                    <Icon className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-mono text-primary uppercase tracking-widest font-bold">
                    {ch.eyebrow}
                  </span>
                </div>

                <div className="reveal-item max-w-3xl space-y-4">
                  <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-on-surface">
                    {ch.title}
                  </h2>
                  <p className="text-on-surface-variant text-base leading-relaxed">{ch.description}</p>
                </div>

                {ch.cards && (
                  <div className="reveal-item grid md:grid-cols-3 gap-5">
                    {ch.cards.map((c) => (
                      <div key={c.tag} className="p-5 bg-surface-high/70 border border-outline-variant/50 space-y-2">
                        <span className="text-[10px] font-mono text-primary font-bold tracking-widest">{c.tag}</span>
                        <h3 className="font-display text-lg font-bold text-on-surface">{c.title}</h3>
                        <p className="text-xs font-mono text-on-surface-variant leading-relaxed">{c.body}</p>
                      </div>
                    ))}
                  </div>
                )}

                {ch.stats && (
                  <div className="reveal-item grid sm:grid-cols-3 gap-5">
                    {ch.stats.map((s) => (
                      <div key={s.label} className="p-6 bg-surface-high/70 border border-primary/30 text-center">
                        <div className="font-display text-4xl font-bold text-primary">{s.value}</div>
                        <div className="text-xs font-mono text-on-surface-variant mt-1 uppercase">{s.label}</div>
                      </div>
                    ))}
                  </div>
                )}

                {ch.flow && (
                  <div className="reveal-item flex flex-wrap items-center gap-2">
                    {ch.flow.map((step, sIdx) => (
                      <React.Fragment key={step}>
                        <div className="px-4 py-2.5 bg-surface-high border border-primary/35 text-xs font-mono font-bold text-on-surface">
                          0{sIdx + 1}. {step}
                        </div>
                        {sIdx < ch.flow.length - 1 && <ArrowRight className="w-4 h-4 text-primary hidden sm:block" />}
                      </React.Fragment>
                    ))}
                  </div>
                )}

                {ch.approvalPreview && (
                  <div className="reveal-item p-6 bg-surface-high/80 border border-tertiary/40 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="text-[10px] font-mono text-tertiary font-bold uppercase tracking-widest">
                        {ch.approvalPreview.code} · PENDING HUMAN SIGN-OFF
                      </div>
                      <div className="font-display text-lg font-bold text-on-surface">{ch.approvalPreview.entity}</div>
                      <p className="text-xs font-mono text-on-surface-variant">{ch.approvalPreview.summary}</p>
                    </div>
                    <div className="flex gap-3 shrink-0">
                      <Link
                        to={user ? '/app/approvals' : '/login'}
                        className="px-4 py-2 border border-outline-variant text-xs font-mono uppercase hover:border-primary"
                      >
                        Review &amp; Edit
                      </Link>
                      <Link
                        to={user ? '/app/approvals' : '/login'}
                        className="px-4 py-2 bg-primary text-on-primary text-xs font-mono font-bold uppercase"
                      >
                        Approve Action
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>
        );
      })}

      {/* CHAPTER 08 · GROWTH & FINAL CTA */}
      <section id="chapter-8" className="story-section relative z-10 min-h-[75vh] flex items-center px-6 py-24">
        <div className="max-w-5xl mx-auto w-full glass-panel p-10 sm:p-14 text-center space-y-6">
          <div className="reveal-item inline-flex items-center gap-2 px-3 py-1 bg-primary/10 border border-primary/40 text-primary text-[11px] font-mono uppercase tracking-widest">
            <Rocket className="w-3.5 h-3.5" /> 08 · GROWTH &amp; EXECUTION
          </div>
          <h2 className="reveal-item font-display text-3xl sm:text-5xl font-bold tracking-tight text-on-surface">
            Take command of your entire business operations today.
          </h2>
          <p className="reveal-item text-on-surface-variant max-w-2xl mx-auto text-base">
            Start with real PostgreSQL persistence, AI-scored leads, human-approved outreach, and automated reporting in seconds.
          </p>
          <div className="reveal-item flex flex-wrap justify-center gap-4 pt-2">
            <Link
              to={user ? '/app/dashboard' : '/register'}
              className="px-8 py-4 bg-primary text-on-primary text-xs font-mono font-bold uppercase tracking-wider inline-flex items-center gap-2 hover:brightness-110"
            >
              {user ? 'Go to Dashboard' : 'Create Operator Account'} <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/features"
              className="px-8 py-4 border border-outline-variant text-on-surface text-xs font-mono uppercase tracking-wider hover:border-primary"
            >
              Explore All 9 Modules
            </Link>
          </div>
        </div>
      </section>

      <footer className="relative z-10 border-t border-outline-variant/40 bg-surface-low/90 backdrop-blur-md px-6 py-8">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-mono text-outline">
          <div>© {new Date().getFullYear()} ORBITOPS AI · AUTONOMOUS OPERATIONS CONTROL CENTER</div>
          <div className="flex gap-6">
            <Link to="/features" className="hover:text-primary">Features</Link>
            <Link to="/how-it-works" className="hover:text-primary">How It Works</Link>
            <Link to="/about" className="hover:text-primary">About</Link>
            <Link to="/login" className="hover:text-primary">Sign In</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
