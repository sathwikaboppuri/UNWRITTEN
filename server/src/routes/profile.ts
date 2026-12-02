import { Router } from 'express';
import { z } from 'zod';
import { getDb, nowIso, parseJsonArray } from '../db/database.js';
import { clearSessionCookie, requireAuth } from '../middleware/auth.js';

export const profileRouter = Router();
profileRouter.use(requireAuth);

const updateProfileSchema = z.object({
  displayName: z.string().trim().min(1).max(80),
  bio: z.string().max(600).default(''),
  lifeStage: z.string().max(120).default(''),
  location: z.string().max(120).default(''),
  coreValues: z.array(z.string().trim().min(1).max(60)).max(8).default([]),
  voicePreference: z.string().max(120).default('default'),
});

profileRouter.get('/', (req, res) => {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT u.id, u.email, u.created_at, p.display_name, p.bio, p.life_stage, p.location, p.core_values_json, p.voice_preference, p.updated_at
       FROM users u
       LEFT JOIN profiles p ON p.user_id = u.id
       WHERE u.id = ?`
    )
    .get(req.user!.id) as Record<string, unknown> | undefined;

  if (!row) {
    res.status(404).json({ error: 'Profile not found.' });
    return;
  }

  res.json({
    id: row.id,
    email: row.email,
    createdAt: row.created_at,
    profile: {
      displayName: (row.display_name as string) || req.user!.displayName,
      bio: (row.bio as string) || '',
      lifeStage: (row.life_stage as string) || '',
      location: (row.location as string) || '',
      coreValues: parseJsonArray<string>(row.core_values_json),
      voicePreference: (row.voice_preference as string) || 'default',
      updatedAt: row.updated_at,
    },
  });
});

profileRouter.put('/', (req, res) => {
  const parsed = updateProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile data.' });
    return;
  }

  const db = getDb();
  const ts = nowIso();
  const data = parsed.data;

  db.prepare(
    `INSERT INTO profiles (user_id, display_name, bio, life_stage, location, core_values_json, voice_preference, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET
       display_name = excluded.display_name,
       bio = excluded.bio,
       life_stage = excluded.life_stage,
       location = excluded.location,
       core_values_json = excluded.core_values_json,
       voice_preference = excluded.voice_preference,
       updated_at = excluded.updated_at`
  ).run(
    req.user!.id,
    data.displayName,
    data.bio,
    data.lifeStage,
    data.location,
    JSON.stringify(data.coreValues),
    data.voicePreference,
    ts
  );

  res.json({
    profile: {
      ...data,
      updatedAt: ts,
    },
  });
});

profileRouter.delete('/', (req, res) => {
  const db = getDb();
  db.prepare('DELETE FROM users WHERE id = ?').run(req.user!.id);
  clearSessionCookie(res);
  res.json({ ok: true, message: 'Account and all associated explorations have been permanently deleted.' });
});
