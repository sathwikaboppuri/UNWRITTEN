import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { AIProviderError } from '../ai/providers.js';
import { runEchoGeneration } from '../ai/workflows.js';
import { getDb, nowIso, parseJsonArray } from '../db/database.js';
import { requireAuth } from '../middleware/auth.js';
import { getProfileContext } from './helpers.js';

export const echoesRouter = Router();
echoesRouter.use(requireAuth);

const generateEchoSchema = z.object({
  scenarioId: z.string().uuid(),
  contextPrompt: z.string().trim().max(400).optional(),
  allowLocalFallback: z.boolean().optional(),
});

echoesRouter.post('/generate', async (req, res) => {
  const parsed = generateEchoSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Valid scenarioId is required.' });
    return;
  }

  const db = getDb();
  const userId = req.user!.id;
  const scenario = db
    .prepare('SELECT * FROM scenarios WHERE id = ? AND user_id = ?')
    .get(parsed.data.scenarioId, userId) as Record<string, unknown> | undefined;

  if (!scenario) {
    res.status(404).json({ error: 'Scenario not found.' });
    return;
  }

  try {
    const profile = getProfileContext(db, userId);
    const existingCount = db
      .prepare('SELECT COUNT(*) AS cnt FROM echoes WHERE scenario_id = ?')
      .get(scenario.id as string) as { cnt: number };

    const { data, source } = await runEchoGeneration(
      {
        scenarioTitle: scenario.title as string,
        pivotalChoice: scenario.pivotal_choice as string,
        personaName: scenario.persona_name as string,
        personaBackstory: scenario.persona_backstory as string,
        sacrifices: parseJsonArray<string>(scenario.sacrifices_json),
        opportunities: parseJsonArray<string>(scenario.opportunities_json),
        contextPrompt: parsed.data.contextPrompt,
        seedIndex: Number(existingCount.cnt),
      },
      profile,
      { allowLocalFallback: parsed.data.allowLocalFallback }
    );

    const id = crypto.randomUUID();
    const ts = nowIso();

    db.prepare(
      `INSERT INTO echoes (
        id, exploration_id, scenario_id, user_id, title, context_prompt, transcript,
        emotional_tone, duration_seconds, voice_pitch, voice_rate, play_count,
        generation_source, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
    ).run(
      id,
      scenario.exploration_id as string,
      scenario.id as string,
      userId,
      data.title,
      parsed.data.contextPrompt || 'On-demand voice echo',
      data.transcript,
      data.emotionalTone,
      data.durationSeconds,
      data.voicePitch,
      data.voiceRate,
      source,
      ts
    );

    res.status(201).json({
      echo: {
        id,
        explorationId: scenario.exploration_id,
        scenarioId: scenario.id,
        title: data.title,
        contextPrompt: parsed.data.contextPrompt || 'On-demand voice echo',
        transcript: data.transcript,
        emotionalTone: data.emotionalTone,
        durationSeconds: data.durationSeconds,
        voicePitch: data.voicePitch,
        voiceRate: data.voiceRate,
        playCount: 0,
        lastPlayedAt: null,
        generationSource: source,
        createdAt: ts,
      },
    });
  } catch (err) {
    if (err instanceof AIProviderError) {
      res.status(err.statusCode).json({ error: err.message, code: err.code });
      return;
    }
    console.error(err);
    res.status(500).json({ error: 'Failed to generate Echo.' });
  }
});

echoesRouter.post('/:id/played', (req, res) => {
  const db = getDb();
  const ts = nowIso();
  const result = db
    .prepare(
      `UPDATE echoes
       SET play_count = play_count + 1, last_played_at = ?
       WHERE id = ? AND user_id = ?`
    )
    .run(ts, req.params.id, req.user!.id);

  if (result.changes === 0) {
    res.status(404).json({ error: 'Echo not found.' });
    return;
  }

  const updated = db
    .prepare('SELECT play_count, last_played_at FROM echoes WHERE id = ?')
    .get(req.params.id) as { play_count: number; last_played_at: string };

  res.json({ playCount: updated.play_count, lastPlayedAt: updated.last_played_at });
});
