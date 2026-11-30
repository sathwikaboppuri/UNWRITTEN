# UNWRITTEN

**Meet the lives you haven't lived.**

UNWRITTEN is a full-stack, voice-first alternate-life exploration platform. Users speak naturally about pivotal life decisions, inspect structured facts vs. assumptions, explore three distinct hypothetical 5-year futures, converse by voice or text with AI Future Selves living those timelines, fork alternate branches visually without overwriting original timelines, listen to voice Echoes, and compare tradeoffs in the Regret Mirror.

---

## Architecture

- **Frontend (`client/`)**: React 19 + TypeScript + Vite + Tailwind CSS v4 + React Router.
  - `src/lib/voice.ts`: Browser-first `VoiceEngine` using Web Speech API (`SpeechRecognition`), Web Audio API (`AnalyserNode` feeding live Canvas waveforms in `VoiceOrb`), and `SpeechSynthesis` with per-persona voice tuning and full text fallback—structured for clean future upgrade to WebRTC/WebSocket real-time voice APIs.
- **Backend (`server/`)**: Node.js + Express + TypeScript + SQLite (`node:sqlite` `DatabaseSync`, WAL mode, foreign keys enforced).
  - 12 persistent relational tables: `users`, `profiles`, `sessions`, `password_reset_tokens`, `explorations`, `scenarios`, `scenario_events`, `branches`, `conversations`, `messages`, `echoes`, `reflections`.
  - Scrypt password hashing, HTTP-only session cookies, per-user authorization checks on every resource.
  - Server-side AI workflows (`server/src/ai/workflows.ts`) supporting Google Gemini (`GEMINI_API_KEY`) and OpenAI (`OPENAI_API_KEY`) with Zod schema validation and explicit separation of `knownFacts` vs `assumptions`.

---

## Environment Configuration (`.env`)

Copy `.env.example` to `.env` in the project root:

```bash
cp .env.example .env
```

### Required for Live AI Generation
Configure **either** of these server-side keys in `.env` (never exposed to frontend code):
- `GEMINI_API_KEY` (and optional `GEMINI_MODEL`, default `gemini-2.5-flash`)
- `OPENAI_API_KEY` (and optional `OPENAI_MODEL`, default `gpt-4o-mini`)

> **Honest Configuration Behavior**: When neither key is set, `/api/system/status` reports `aiConfigured: false`. The UI clearly informs you and lets you opt into **Transparent Local Heuristic Mode** (`ALLOW_LOCAL_SYNTHESIS_FALLBACK=true`), where outputs are clearly badged as `Local Heuristic (No AI Key)` rather than pretending an external AI responded.

### Optional for Password Recovery Email Delivery
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`
- When SMTP is unconfigured in local development (`NODE_ENV=development`), password recovery returns a clearly labeled single-use development token instead of pretending an email was dispatched.

---

## Running Locally

```bash
# Install dependencies (if not already installed)
npm install
npm --prefix server install
npm --prefix client install

# Development (runs API on :4000 and Vite client on :5173)
npm run dev

# Run backend end-to-end integration tests
npm test

# Production build & start
npm run build
npm start
```
