import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '../..');

dotenv.config({ path: path.join(rootDir, '.env') });

export type AIProviderName = 'gemini' | 'openai' | 'none';

const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
const openaiKey = (process.env.OPENAI_API_KEY || '').trim();
const preferredProvider = (process.env.AI_PROVIDER || 'auto').trim().toLowerCase();

function resolveActiveAIProvider(): AIProviderName {
  if (preferredProvider === 'gemini' && geminiKey) return 'gemini';
  if (preferredProvider === 'openai' && openaiKey) return 'openai';
  if (geminiKey) return 'gemini';
  if (openaiKey) return 'openai';
  return 'none';
}

const rawDbPath = process.env.DATABASE_PATH || path.join(rootDir, 'data', 'unwritten.db');
const resolvedDbPath = path.isAbsolute(rawDbPath)
  ? rawDbPath
  : path.resolve(path.join(rootDir, 'server'), rawDbPath);

export const config = {
  port: Number(process.env.PORT || 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  rootDir,
  databasePath: resolvedDbPath,
  sessionSecret:
    process.env.SESSION_SECRET || 'unwritten-dev-session-secret-replace-in-production',
  sessionTtlDays: Math.max(1, Number(process.env.SESSION_TTL_DAYS || 14)),
  geminiApiKey: geminiKey,
  geminiModel: (process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim(),
  openaiApiKey: openaiKey,
  openaiModel: (process.env.OPENAI_MODEL || 'gpt-4o-mini').trim(),
  activeAIProvider: resolveActiveAIProvider(),
  allowLocalSynthesisFallback:
    (process.env.ALLOW_LOCAL_SYNTHESIS_FALLBACK ?? 'true').toLowerCase() !== 'false',
  smtp: {
    host: (process.env.SMTP_HOST || '').trim(),
    port: Number(process.env.SMTP_PORT || 587),
    secure: (process.env.SMTP_SECURE || 'false').toLowerCase() === 'true',
    user: (process.env.SMTP_USER || '').trim(),
    pass: (process.env.SMTP_PASS || '').trim(),
    from: (process.env.SMTP_FROM || 'UNWRITTEN <noreply@unwritten.local>').trim(),
  },
};

export function getSystemStatus() {
  const smtpConfigured = Boolean(config.smtp.host && config.smtp.user && config.smtp.pass);
  const aiConfigured = config.activeAIProvider !== 'none';

  return {
    aiConfigured,
    activeAIProvider: config.activeAIProvider,
    aiModel:
      config.activeAIProvider === 'gemini'
        ? config.geminiModel
        : config.activeAIProvider === 'openai'
          ? config.openaiModel
          : null,
    allowLocalSynthesisFallback: config.allowLocalSynthesisFallback,
    smtpConfigured,
    voiceCapabilities: {
      browserSpeechRecognition: true,
      browserSpeechSynthesis: true,
      realtimeVoiceApiConfigured: false,
      architectureReadyForRealtime: true,
    },
    requiredEnvVars: [
      {
        key: 'GEMINI_API_KEY',
        configured: Boolean(config.geminiApiKey),
        purpose: 'Server-side Google Gemini API for dilemma analysis, parallel lives, future-self dialogue, branching, echoes, and convergence.',
        optionalIf: 'OPENAI_API_KEY is set',
      },
      {
        key: 'OPENAI_API_KEY',
        configured: Boolean(config.openaiApiKey),
        purpose: 'Alternative server-side OpenAI API if Gemini is not used.',
        optionalIf: 'GEMINI_API_KEY is set',
      },
      {
        key: 'SMTP_HOST / SMTP_USER / SMTP_PASS',
        configured: smtpConfigured,
        purpose: 'Outbound email delivery for password recovery links.',
        optionalIf: 'Running locally in development preview mode',
      },
    ],
  };
}
