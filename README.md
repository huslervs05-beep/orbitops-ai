# OrbitOps AI

**One Platform. Smarter Business. Automated Growth.**

OrbitOps AI is a full-stack, AI-powered Business Operations Control Center that connects leads, smart follow-ups, customer queries, human-in-the-loop approvals, automated business reports, and a unified activity audit log on top of PostgreSQL.

---

## Architecture

- **Frontend (`frontend/`)**: React 18, Vite, Tailwind CSS, React Router, Lucide React, Framer Motion, Three.js / React Three Fiber, GSAP + ScrollTrigger.
- **Backend (`backend/`)**: Node.js, Express.js, Prisma ORM, PostgreSQL, JWT authentication, `bcryptjs`, Zod validation, `multer`, `csv-parse`, `exceljs`, `node-cron`, Helmet, CORS, Rate Limiting.
- **AI Service (`ai-service/`)**: Python, FastAPI, Pydantic, `google-genai` (Gemini API structured JSON responses with automatic deterministic Demo Fallback Mode when `GEMINI_API_KEY` is absent).
- **Automation (`n8n/`)**: Optional n8n webhook workflow template triggered only when an operator approves an action in the Approval Queue.

---

## Implemented Modules

1. **Login & Authentication (`/login`, `/register`)**: Email/password registration, password strength validation, bcrypt hashing, JWT session persistence, protected routes, and profile/integration settings.
2. **Centralized Dashboard (`/app/dashboard`)**: Real-time PostgreSQL metrics (Total/New/Qualified/Converted/Lost leads, conversion rate, pending & overdue follow-ups, customer queries, high-priority queries, pending approvals), interactive pipeline charts, and AI business insights.
3. **AI Lead Management (`/app/leads`)**: Full CRUD, search, status/priority filtering, sorting, CSV/XLSX upload with automatic column mapping, row validation, duplicate detection, and preview confirmation before import.
4. **Lead Detail Dossier (`/app/leads/:id`)**: Full customer profile, inline edits, status & notes, follow-up history, activity timeline, AI scoring, and one-click AI follow-up draft generation.
5. **Smart Follow-up Agent (`/app/follow-ups`)**: Overdue / Today / Upcoming / Completed views, rescheduling, priority tagging, AI next-date recommendations, and AI follow-up drafts routed to the Approval Queue.
6. **AI Customer Query Management (`/app/queries`)**: 8 categories (`PAYMENT`, `ORDER`, `DELIVERY`, `PRODUCT`, `TECHNICAL`, `ACCOUNT`, `REFUND`, `GENERAL`), 5 statuses, urgency & sentiment detection, team assignment, editable AI responses, and Approval Queue routing.
7. **Automated Business Reports (`/app/reports`)**: Daily, weekly, monthly, and custom date-range metrics from PostgreSQL, AI executive summary & risk analysis, and CSV export.
8. **Approval Queue (`/app/approvals`)**: Centralized human-in-the-loop review, edit, approve/execute, and reject gate with optional n8n webhook dispatch.
9. **Activity Log (`/app/activity`)**: Searchable, filterable PostgreSQL audit log preserving history across lead deletions.

---

## Local Development Setup

### Prerequisites
- Node.js 18+ and npm
- Python 3.11+ (`uv` or `pip`)
- PostgreSQL 15+ (or use the included local `embedded-postgres` helper in `backend/` for zero-config local dev)

### 1. Environment Variables
Copy `.env.example` into `backend/.env` and `ai-service/.env` (never commit real keys):
```bash
cp .env.example backend/.env
```
If you have a Gemini API key, create `ai-service/.env`:
```env
AI_PORT=8000
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=gemini-2.5-flash
```
> **Note:** If `GEMINI_API_KEY` is omitted, OrbitOps AI runs cleanly in **Demo Fallback Mode**, clearly labeled in API responses and UI banners.

### 2. Database Setup & Seed
```bash
cd backend
npm install
npm run pg:start          # Starts local PostgreSQL on port 54329 (skip if using external DATABASE_URL)
npx prisma migrate deploy
npm run prisma:seed       # Seeds demo operator: elena@orbitops.ai / OrbitOps!2026
```

### 3. Start the Python AI Service (Port 8000)
```bash
cd ai-service
uv venv .venv && uv pip install --python .venv/bin/python -r requirements.txt
.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000
```

### 4. Start the Express Backend (Port 4000)
```bash
cd backend
npm run dev
```

### 5. Start the React Frontend (Port 5173)
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`. You can register a new operator account or click **Fill Demo Credentials** on `/login` (`elena@orbitops.ai` / `OrbitOps!2026`).

---

## Running Automated Tests

- **AI Service (pytest)**:
  ```bash
  cd ai-service && .venv/bin/pytest -v
  ```
- **Backend API & PostgreSQL Integration (Vitest + Supertest)**:
  ```bash
  cd backend && npm test
  ```
- **Frontend UI & Routing (Vitest + React Testing Library) + Production Build**:
  ```bash
  cd frontend && npm test && npm run build
  ```

---

## Deployment

### Frontend (Vercel)
1. Import `frontend/` in Vercel (`framework: Vite`, `buildCommand: npm run build`, `outputDirectory: dist`).
2. `frontend/vercel.json` handles SPA client routing rewrites.
3. Set `VITE_API_URL` to your deployed Render backend URL (e.g., `https://orbitops-backend.onrender.com/api`).

### Backend, AI Service & PostgreSQL (Render)
1. Use the root `render.yaml` Blueprint in Render to provision:
   - `orbitops-postgres` (Managed PostgreSQL)
   - `orbitops-ai-service` (Python FastAPI)
   - `orbitops-backend` (Node/Express + Prisma migrations)
2. Set secret environment variables in Render Dashboard:
   - `GEMINI_API_KEY` on `orbitops-ai-service`
   - `AI_SERVICE_URL` on `orbitops-backend` (pointing to your `orbitops-ai-service` URL)
   - `CORS_ORIGIN` on `orbitops-backend` (pointing to your Vercel frontend URL)
