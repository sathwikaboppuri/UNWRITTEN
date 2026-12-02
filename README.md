# UNWRITTEN

### Meet the lives you haven't lived.

"UNWRITTEN is a voice-first AI platform that lets you explore alternate versions of your future before making life's biggest decisions."

What if you chose a different career? Moved to another country? Started that business? Followed a completely different path?

UNWRITTEN transforms these questions into interactive, AI-powered future experiences. Explore three possible five-year timelines, meet the versions of yourself living those futures, and discover the possibilities behind every decision.

---

## ✨ Key Features

- **Voice-First Interaction:** Speak naturally with the platform or use text input.
- **Alternate Future Exploration:** Explore three distinct hypothetical five-year futures based on a pivotal life decision.
- **AI Future Selves:** Have conversations with AI-powered versions of yourself living in different timelines.
- **Facts vs. Assumptions:** Separate known facts from assumptions to make uncertainty visible.
- **Branching Timelines:** Create alternate branches without overwriting your original scenarios.
- **Voice Echoes:** Listen to voice-based reflections from your possible futures.
- **Regret Mirror:** Compare possible outcomes, opportunities, and trade-offs across different paths.
- **Persistent Accounts:** Authentication and saved exploration data backed by a relational database.

---

## 🏗️ Architecture

UNWRITTEN uses a full-stack architecture with a React frontend and a Node.js backend.

### Frontend — `client/`

- React 19
- TypeScript
- Vite
- Tailwind CSS v4
- React Router
- Web Speech API
- Web Audio API

The browser-based voice engine supports speech recognition, speech synthesis, and live audio waveform visualization through the VoiceOrb interface.

### Backend — `server/`

- Node.js
- Express
- TypeScript
- SQLite
- Zod
- Google Gemini / OpenAI integrations

The backend manages authentication, persistent data, AI workflows, and user-specific resources.

### Database

SQLite provides persistent storage through 12 relational tables:

`users`, `profiles`, `sessions`, `password_reset_tokens`, `explorations`, `scenarios`, `scenario_events`, `branches`, `conversations`, `messages`, `echoes`, and `reflections`.

Security includes:
- Scrypt password hashing
- HTTP-only session cookies
- Per-user resource authorization
- Server-side AI API key handling

---

## 🤖 AI Integration

UNWRITTEN supports server-side AI generation through:

- Google Gemini
- OpenAI

AI workflows use structured output validation with Zod and maintain an explicit distinction between `knownFacts` and `assumptions`.

### Transparent Local Fallback

When an external AI provider is not configured, the application can use its local heuristic fallback when enabled.

Fallback-generated content is clearly identified as **Local Heuristic (No AI Key)** rather than being presented as an external AI response.

---

## ⚙️ Getting Started

### Prerequisites

- Node.js
- npm
- A Google Gemini API key or OpenAI API key for live AI generation

### 1. Clone the repository

```bash
git clone https://github.com/sathwikaboppuri/UNWRITTEN.git
cd UNWRITTEN
```

### 2. Install dependencies

```bash
npm install
npm --prefix server install
npm --prefix client install
```

### 3. Configure environment variables

Copy `.env.example` to `.env` in the project root.

```bash
cp .env.example .env
```

On Windows, you can also copy `.env.example` manually and rename the copy to `.env`.

### 4. Configure AI

Add your API key to the root `.env` file:

```env
GEMINI_API_KEY=your_gemini_api_key
```

Alternatively, configure:

```env
OPENAI_API_KEY=your_openai_api_key
```

Use the appropriate `GEMINI_MODEL` or `OPENAI_MODEL` setting from your environment configuration.

**Security:** Never commit or publish `.env` or expose API keys in frontend code. Keep `.env.example` free of real credentials.

### 5. Start the application

```bash
npm run dev
```

Development services:

- Frontend: http://localhost:5173
- Backend API: http://localhost:4000

---

## 🧪 Testing & Production Build

Run backend integration tests:

```bash
npm test
```

Check TypeScript:

```bash
npm run typecheck
```

Create a production build:

```bash
npm run build
```

Start the production server:

```bash
npm start
```

---

## 🌍 Vision

UNWRITTEN is built around one idea:

**You cannot live every possible life. But you can explore the possibilities before choosing one.**

Instead of simply predicting the future, UNWRITTEN helps people imagine, question, compare, and reflect on the lives they could create.

### Meet the lives you haven't lived.

---

## 📌 Project

**UNWRITTEN — Voice-First AI Platform for Exploring Alternate Possible Futures**

Built with React, TypeScript, Node.js, SQLite, and AI integrations.