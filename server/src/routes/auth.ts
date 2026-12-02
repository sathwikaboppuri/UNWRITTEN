import crypto from 'node:crypto';
import { Router } from 'express';
import nodemailer from 'nodemailer';
import { z } from 'zod';
import { config } from '../config.js';
import { getDb, nowIso, parseJsonArray } from '../db/database.js';
import {
  clearSessionCookie,
  createSession,
  hashPassword,
  hashToken,
  requireAuth,
  SESSION_COOKIE_NAME,
  setSessionCookie,
  verifyPassword,
} from '../middleware/auth.js';

export const authRouter = Router();

const signupSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  displayName: z.string().trim().min(1, 'Display name is required').max(80),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const forgotSchema = z.object({
  email: z.string().email(),
});

const resetSchema = z.object({
  token: z.string().min(10),
  newPassword: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

function buildUserPayload(userId: string) {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT u.id, u.email, u.created_at, p.display_name, p.bio, p.life_stage, p.location, p.core_values_json, p.voice_preference
       FROM users u
       LEFT JOIN profiles p ON p.user_id = u.id
       WHERE u.id = ?`
    )
    .get(userId) as
    | {
        id: string;
        email: string;
        created_at: string;
        display_name: string | null;
        bio: string | null;
        life_stage: string | null;
        location: string | null;
        core_values_json: string | null;
        voice_preference: string | null;
      }
    | undefined;

  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    createdAt: row.created_at,
    profile: {
      displayName: row.display_name || row.email.split('@')[0],
      bio: row.bio || '',
      lifeStage: row.life_stage || '',
      location: row.location || '',
      coreValues: parseJsonArray<string>(row.core_values_json),
      voicePreference: row.voice_preference || 'default',
    },
  };
}

authRouter.post('/signup', (req, res) => {
  const parsed = signupSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid signup input.' });
    return;
  }

  const email = parsed.data.email.trim().toLowerCase();
  const db = getDb();
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const userId = crypto.randomUUID();
  const passwordHash = hashPassword(parsed.data.password);
  const ts = nowIso();

  db.prepare(
    'INSERT INTO users (id, email, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?)'
  ).run(userId, email, passwordHash, ts, ts);

  db.prepare(
    `INSERT INTO profiles (user_id, display_name, bio, life_stage, location, core_values_json, voice_preference, updated_at)
     VALUES (?, ?, '', '', '', '[]', 'default', ?)`
  ).run(userId, parsed.data.displayName.trim(), ts);

  const session = createSession(userId);
  setSessionCookie(res, session.token, session.expiresAt);

  res.status(201).json({ user: buildUserPayload(userId) });
});

authRouter.post('/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Valid email and password are required.' });
    return;
  }

  const email = parsed.data.email.trim().toLowerCase();
  const db = getDb();
  const userRow = db
    .prepare('SELECT id, password_hash FROM users WHERE email = ?')
    .get(email) as { id: string; password_hash: string } | undefined;

  if (!userRow || !verifyPassword(parsed.data.password, userRow.password_hash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const session = createSession(userRow.id);
  setSessionCookie(res, session.token, session.expiresAt);

  res.json({ user: buildUserPayload(userRow.id) });
});

authRouter.post('/logout', (req, res) => {
  const rawToken = req.cookies?.[SESSION_COOKIE_NAME];
  if (rawToken && typeof rawToken === 'string') {
    const db = getDb();
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(rawToken));
  }
  clearSessionCookie(res);
  res.json({ ok: true });
});

authRouter.get('/me', requireAuth, (req, res) => {
  const user = buildUserPayload(req.user!.id);
  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  res.json({ user });
});

authRouter.post('/forgot-password', async (req, res) => {
  const parsed = forgotSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }

  const email = parsed.data.email.trim().toLowerCase();
  const db = getDb();
  const userRow = db.prepare('SELECT id FROM users WHERE email = ?').get(email) as
    | { id: string }
    | undefined;

  const smtpConfigured = Boolean(config.smtp.host && config.smtp.user && config.smtp.pass);

  if (!userRow) {
    res.json({
      ok: true,
      emailSent: smtpConfigured,
      smtpConfigured,
      message: smtpConfigured
        ? 'If an account matches that email, a password recovery link has been sent.'
        : 'SMTP is not configured on this server. If an account exists, no email could be dispatched.',
    });
    return;
  }

  const rawToken = crypto.randomBytes(24).toString('base64url');
  const tokenHash = hashToken(rawToken);
  const createdAt = nowIso();
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();

  db.prepare(
    `INSERT INTO password_reset_tokens (id, user_id, token_hash, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?)`
  ).run(crypto.randomUUID(), userRow.id, tokenHash, expiresAt, createdAt);

  const resetUrl = `${config.clientOrigin}/auth/reset-password?token=${encodeURIComponent(rawToken)}`;

  if (smtpConfigured) {
    try {
      const transporter = nodemailer.createTransport({
        host: config.smtp.host,
        port: config.smtp.port,
        secure: config.smtp.secure,
        auth: { user: config.smtp.user, pass: config.smtp.pass },
      });

      await transporter.sendMail({
        from: config.smtp.from,
        to: email,
        subject: 'UNWRITTEN — Password Recovery',
        text: `Reset your UNWRITTEN password using this single-use link (valid for 30 minutes):\n\n${resetUrl}`,
      });

      res.json({
        ok: true,
        emailSent: true,
        smtpConfigured: true,
        message: 'A password recovery link has been sent to your email address.',
      });
      return;
    } catch (err) {
      res.status(502).json({
        error: `SMTP email delivery failed: ${(err as Error).message}`,
      });
      return;
    }
  }

  // Honest local dev preview when SMTP is not configured
  res.json({
    ok: true,
    emailSent: false,
    smtpConfigured: false,
    devResetToken: !config.isProd ? rawToken : undefined,
    message: !config.isProd
      ? 'SMTP email service is not configured in .env. In local development, you can use the single-use recovery token below to test password reset.'
      : 'Password recovery email could not be sent because SMTP is not configured on this server.',
  });
});

authRouter.post('/reset-password', (req, res) => {
  const parsed = resetSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid reset request.' });
    return;
  }

  const db = getDb();
  const tokenHash = hashToken(parsed.data.token.trim());
  const tokenRow = db
    .prepare(
      `SELECT id, user_id, expires_at, used_at
       FROM password_reset_tokens
       WHERE token_hash = ?`
    )
    .get(tokenHash) as
    | { id: string; user_id: string; expires_at: string; used_at: string | null }
    | undefined;

  if (!tokenRow || tokenRow.used_at || new Date(tokenRow.expires_at).getTime() <= Date.now()) {
    res.status(400).json({ error: 'Recovery token is invalid or has expired.' });
    return;
  }

  const newHash = hashPassword(parsed.data.newPassword);
  const ts = nowIso();

  db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').run(
    newHash,
    ts,
    tokenRow.user_id
  );
  db.prepare('UPDATE password_reset_tokens SET used_at = ? WHERE id = ?').run(ts, tokenRow.id);
  // Invalidate older sessions on password change
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(tokenRow.user_id);

  res.json({ ok: true, message: 'Password updated successfully. You may now sign in.' });
});
