import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { AIProviderError } from '../ai/providers.js';
import { runConvergenceAnalysis } from '../ai/workflows.js';
import { getDb, nowIso, parseJsonArray } from '../db/database.js';
import { requireAuth } from '../middleware/auth.js';
import { getProfileContext } from './helpers.js';

export const reflectionsRouter = Router();
reflectionsRouter.use(requireAuth);

const generateMirrorSchema = z.object({
  allowLocalFallback: z.boolean().optional(),
});

const updateNotesSchema = z.object({
  userNotes: z.string().max(6000),
  emotionalResonance: z.string().max(500).optional(),
});

reflectionsRouter.post('/:explorationId/generate', async (req, res) => {
  const parsed = generateMirrorSchema.safeParse(req.body || {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid request.' });
    return;
  }

  const db = getDb();
  const userId = req.user!.id;
  const { explorationId } = req.params;

  const exp = db
    .prepare('SELECT * FROM explorations WHERE id = ? AND user_id = ?')
    .get(explorationId, userId) as Record<string, unknown> | undefined;

  if (!exp) {
    res.status(404).json({ error: 'Exploration not found.' });
    return;
  }

  const scenarioRows = db
    .prepare('SELECT * FROM scenarios WHERE exploration_id = ? AND user_id = ? ORDER BY slot_index ASC')
    .all(explorationId, userId) as Array<Record<string, unknown>>;

  if (scenarioRows.length === 0) {
    res.status(400).json({ error: 'Generate parallel futures before opening the Regret Mirror.' });
    return;
  }

  const branchRows = db
    .prepare('SELECT changed_decision, rationale FROM branches WHERE exploration_id = ? AND user_id = ?')
    .all(explorationId, userId) as Array<{ changed_decision: string; rationale: string }>;

  try {
    const profile = getProfileContext(db, userId);
    const { data, source } = await runConvergenceAnalysis(
      {
        decisionQuestion: exp.decision_question as string,
        goals: parseJsonArray<string>(exp.goals_json),
        fears: parseJsonArray<string>(exp.fears_json),
        scenarios: scenarioRows.map((s) => ({
          title: s.title as string,
          pivotalChoice: s.pivotal_choice as string,
          opportunities: parseJsonArray<string>(s.opportunities_json),
          difficulties: parseJsonArray<string>(s.difficulties_json),
          sacrifices: parseJsonArray<string>(s.sacrifices_json),
          assumptions: parseJsonArray<string>(s.assumptions_json),
        })),
        branches: branchRows.map((b) => ({
          changedDecision: b.changed_decision,
          rationale: b.rationale,
        })),
      },
      profile,
      { allowLocalFallback: parsed.data.allowLocalFallback }
    );

    const existing = db
      .prepare('SELECT id, user_notes FROM reflections WHERE exploration_id = ? AND user_id = ?')
      .get(explorationId, userId) as { id: string; user_notes: string } | undefined;

    const ts = nowIso();
    const reflectionId = existing?.id || crypto.randomUUID();
    const preservedNotes = existing?.user_notes || '';

    db.prepare(
      `INSERT INTO reflections (
        id, exploration_id, user_id, shared_lessons_json, compared_opportunities_json,
        compared_sacrifices_json, potential_regrets_json, unresolved_questions_json,
        user_notes, emotional_resonance, generation_source, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(exploration_id) DO UPDATE SET
        shared_lessons_json = excluded.shared_lessons_json,
        compared_opportunities_json = excluded.compared_opportunities_json,
        compared_sacrifices_json = excluded.compared_sacrifices_json,
        potential_regrets_json = excluded.potential_regrets_json,
        unresolved_questions_json = excluded.unresolved_questions_json,
        emotional_resonance = excluded.emotional_resonance,
        generation_source = excluded.generation_source,
        updated_at = excluded.updated_at`
    ).run(
      reflectionId,
      explorationId,
      userId,
      JSON.stringify(data.sharedLessons),
      JSON.stringify(data.comparedOpportunities),
      JSON.stringify(data.comparedSacrifices),
      JSON.stringify(data.potentialRegrets),
      JSON.stringify(data.unresolvedQuestions),
      preservedNotes,
      data.emotionalResonance,
      source,
      ts,
      ts
    );

    db.prepare('UPDATE explorations SET updated_at = ? WHERE id = ?').run(ts, explorationId);

    res.json({
      reflection: {
        id: reflectionId,
        explorationId,
        sharedLessons: data.sharedLessons,
        comparedOpportunities: data.comparedOpportunities,
        comparedSacrifices: data.comparedSacrifices,
        potentialRegrets: data.potentialRegrets,
        unresolvedQuestions: data.unresolvedQuestions,
        userNotes: preservedNotes,
        emotionalResonance: data.emotionalResonance,
        generationSource: source,
        updatedAt: ts,
      },
    });
  } catch (err) {
    if (err instanceof AIProviderError) {
      res.status(err.statusCode).json({ error: err.message, code: err.code });
      return;
    }
    console.error(err);
    res.status(500).json({ error: 'Failed to synthesize Regret Mirror convergence.' });
  }
});

reflectionsRouter.put('/:explorationId/notes', (req, res) => {
  const parsed = updateNotesSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid notes payload.' });
    return;
  }

  const db = getDb();
  const userId = req.user!.id;
  const { explorationId } = req.params;

  const exp = db
    .prepare('SELECT id FROM explorations WHERE id = ? AND user_id = ?')
    .get(explorationId, userId);

  if (!exp) {
    res.status(404).json({ error: 'Exploration not found.' });
    return;
  }

  const ts = nowIso();
  const existing = db
    .prepare('SELECT id FROM reflections WHERE exploration_id = ? AND user_id = ?')
    .get(explorationId, userId) as { id: string } | undefined;

  if (!existing) {
    db.prepare(
      `INSERT INTO reflections (
        id, exploration_id, user_id, user_notes, emotional_resonance, generation_source, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, 'user', ?, ?)`
    ).run(
      crypto.randomUUID(),
      explorationId,
      userId,
      parsed.data.userNotes,
      parsed.data.emotionalResonance || '',
      ts,
      ts
    );
  } else {
    db.prepare(
      `UPDATE reflections
       SET user_notes = ?,
           emotional_resonance = COALESCE(?, emotional_resonance),
           updated_at = ?
       WHERE exploration_id = ? AND user_id = ?`
    ).run(
      parsed.data.userNotes,
      parsed.data.emotionalResonance ?? null,
      ts,
      explorationId,
      userId
    );
  }

  db.prepare('UPDATE explorations SET updated_at = ? WHERE id = ?').run(ts, explorationId);
  res.json({ ok: true, updatedAt: ts });
});
