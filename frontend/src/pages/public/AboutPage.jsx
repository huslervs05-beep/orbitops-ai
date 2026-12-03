import React from 'react';
import { Link } from 'react-router-dom';
import PublicNav from '../../components/layout/PublicNav';

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-surface text-on-surface cyber-grid">
      <PublicNav />
      <main className="max-w-4xl mx-auto px-6 pt-32 pb-20 space-y-10">
        <div className="space-y-4">
          <div className="text-xs font-mono text-primary uppercase tracking-widest font-bold">
            ABOUT ORBITOPS AI
          </div>
          <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight">
            Built for founders and teams who demand precision over chaos.
          </h1>
          <p className="text-on-surface-variant text-base leading-relaxed">
            OrbitOps AI was engineered around a single conviction: AI should accelerate business
            operations without taking reckless autonomous actions. Every recommendation is grounded
            in real PostgreSQL operational telemetry, and every external message waits for human sign-off.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 gap-6">
          <div className="bg-surface-container border border-outline-variant/50 p-6 space-y-2">
            <h2 className="font-display text-lg font-bold text-primary">Core Stack</h2>
            <ul className="text-xs font-mono text-on-surface-variant space-y-1.5">
              <li>• Frontend: React, Vite, Tailwind CSS, Three.js / R3F, GSAP</li>
              <li>• Backend: Node.js, Express.js, JWT, bcrypt, Zod</li>
              <li>• Database: PostgreSQL + Prisma ORM</li>
              <li>• AI Microservice: Python, FastAPI, Gemini API (Structured JSON)</li>
            </ul>
          </div>
          <div className="bg-surface-container border border-outline-variant/50 p-6 space-y-2">
            <h2 className="font-display text-lg font-bold text-secondary">Reliability Guarantees</h2>
            <ul className="text-xs font-mono text-on-surface-variant space-y-1.5">
              <li>• Honest AI fallback mode if GEMINI_API_KEY is unconfigured</li>
              <li>• Strict ownership checks on every protected API route</li>
              <li>• Preserved audit log history across deletions</li>
              <li>• Optional n8n webhook automation on approved actions</li>
            </ul>
          </div>
        </div>

        <Link
          to="/register"
          className="inline-block px-6 py-3.5 bg-primary text-on-primary text-xs font-mono font-bold uppercase tracking-wider"
        >
          Launch Your Workspace
        </Link>
      </main>
    </div>
  );
}
