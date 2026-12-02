import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { AIProviderError } from '../ai/providers.js';
import {
  runDilemmaUnderstanding,
  runEchoGeneration,
  runThreeFuturesGeneration,
} from '../ai/workflows.js';
import { getDb, nowIso, parseJsonArray } from '../db/database.js';
import { requireAuth } from '../middleware/auth.js';
import {
  getProfileContext,
  insertScenarioWithEvents,
  serializeExploration,
  serializeScenario,
} from './helpers.js';

export const explorationsRouter = Router();
explorationsRouter.use(requireAuth);

const analyzeSchema = z.object({
  transcript: z.string().trim().min(15, 'Please share at least a sentence or two about your dilemma.').max(6000),
  allowLocalFallback: z.boolean().optional(),
});

const updateDilemmaSchema = z.object({
  title: z.string().trim().min(2).max(140).optional(),
  decisionQuestion: z.string().trim().min(4).max(500).optional(),
  goals: z.array(z.string().trim().min(1)).max(8).optional(),
  fears: z.array(z.string().trim().min(1)).max(8).optional(),
  circumstances: z.array(z.string().trim().min(1)).max(8).optional(),
  constraints: z.array(z.string().trim().min(1)).max(8).optional(),
  knownFacts: z.array(z.string().trim().min(1)).max(10).optional(),
  assumptions: z.array(z.string().trim().min(1)).max(10).optional(),
  followUpAnswers: z
    .array(z.object({ question: z.string(), answer: z.string() }))
    .max(6)
    .optional(),
  isSaved: z.boolean().optional(),
});

const generateFuturesSchema = z.object({
  followUpAnswers: z
    .array(z.object({ question: z.string(), answer: z.string() }))
    .optional(),
  allowLocalFallback: z.boolean().optional(),
});

function handleRouteError(res: import('express').Response, err: unknown) {
  if (err instanceof AIProviderError) {
    res.status(err.statusCode).json({ error: err.message, code: err.code });
    return;
  }
  console.error(err);
  res.status(500).json({ error: 'An unexpected server error occurred.' });
}

// List all explorations + saved futures for Dashboard
explorationsRouter.get('/', (req, res) => {
  const db = getDb();
  const userId = req.user!.id;

  const explorationRows = db
    .prepare(
      `SELECT e.*,
        (SELECT COUNT(*) FROM scenarios s WHERE s.exploration_id = e.id) AS scenario_count,
        (SELECT COUNT(*) FROM branches b WHERE b.exploration_id = e.id) AS branch_count,
        (SELECT COUNT(*) FROM echoes ec WHERE ec.exploration_id = e.id) AS echo_count
       FROM explorations e
       WHERE e.user_id = ?
       ORDER BY e.updated_at DESC`
    )
    .all(userId) as Array<Record<string, unknown>>;

  const savedScenarioRows = db
    .prepare(
      `SELECT s.*, e.title AS exploration_title
       FROM scenarios s
       JOIN explorations e ON e.id = s.exploration_id
       WHERE s.user_id = ? AND s.is_saved = 1
       ORDER BY s.created_at DESC`
    )
    .all(userId) as Array<Record<string, unknown>>;

  res.json({
    explorations: explorationRows.map((row) => ({
      ...serializeExploration(row),
      scenarioCount: Number(row.scenario_count || 0),
      branchCount: Number(row.branch_count || 0),
      echoCount: Number(row.echo_count || 0),
    })),
    savedFutures: savedScenarioRows.map((row) => ({
      ...serializeScenario(row),
      explorationTitle: row.exploration_title as string,
    })),
  });
});

// Step 1: Analyze spoken/written dilemma and create exploration record
explorationsRouter.post('/analyze', async (req, res) => {
  const parsed = analyzeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid dilemma input.' });
    return;
  }

  try {
    const db = getDb();
    const profile = getProfileContext(db, req.user!.id);
    const { data, source } = await runDilemmaUnderstanding(parsed.data.transcript, profile, {
      allowLocalFallback: parsed.data.allowLocalFallback,
    });

    const id = crypto.randomUUID();
    const ts = nowIso();

    db.prepare(
      `INSERT INTO explorations (
        id, user_id, title, raw_transcript, summary, status, decision_question,
        goals_json, fears_json, circumstances_json, constraints_json,
        known_facts_json, assumptions_json, follow_up_questions_json, follow_up_answers_json,
        generation_source, is_saved, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, 'dilemma_analyzed', ?, ?, ?, ?, ?, ?, ?, ?, '[]', ?, 1, ?, ?)`
    ).run(
      id,
      req.user!.id,
      data.title,
      parsed.data.transcript,
      data.summary,
      data.decisionQuestion,
      JSON.stringify(data.goals),
      JSON.stringify(data.fears),
      JSON.stringify(data.circumstances),
      JSON.stringify(data.constraints),
      JSON.stringify(data.knownFacts),
      JSON.stringify(data.assumptions),
      JSON.stringify(data.followUpQuestions),
      source,
      ts,
      ts
    );

    const created = db.prepare('SELECT * FROM explorations WHERE id = ?').get(id) as Record<
      string,
      unknown
    >;
    res.status(201).json({ exploration: serializeExploration(created) });
  } catch (err) {
    handleRouteError(res, err);
  }
});

// Get complete exploration studio state
explorationsRouter.get('/:id', (req, res) => {
  const db = getDb();
  const row = db
    .prepare('SELECT * FROM explorations WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user!.id) as Record<string, unknown> | undefined;

  if (!row) {
    res.status(404).json({ error: 'Exploration not found.' });
    return;
  }

  const scenarioRows = db
    .prepare(
      `SELECT * FROM scenarios
       WHERE exploration_id = ? AND user_id = ?
       ORDER BY parent_scenario_id IS NOT NULL ASC, slot_index ASC, created_at ASC`
    )
    .all(req.params.id, req.user!.id) as Array<Record<string, unknown>>;

  const eventRows = db
    .prepare(
      `SELECT se.* FROM scenario_events se
       JOIN scenarios s ON s.id = se.scenario_id
       WHERE s.exploration_id = ? AND se.user_id = ?
       ORDER BY se.sort_order ASC`
    )
    .all(req.params.id, req.user!.id) as Array<Record<string, unknown>>;

  const eventsByScenario = new Map<string, Array<Record<string, unknown>>>();
  for (const ev of eventRows) {
    const sid = ev.scenario_id as string;
    const list = eventsByScenario.get(sid) || [];
    list.push(ev);
    eventsByScenario.set(sid, list);
  }

  const branchRows = db
    .prepare('SELECT * FROM branches WHERE exploration_id = ? AND user_id = ? ORDER BY created_at ASC')
    .all(req.params.id, req.user!.id) as Array<Record<string, unknown>>;

  const echoRows = db
    .prepare('SELECT * FROM echoes WHERE exploration_id = ? AND user_id = ? ORDER BY created_at DESC')
    .all(req.params.id, req.user!.id) as Array<Record<string, unknown>>;

  const reflectionRow = db
    .prepare('SELECT * FROM reflections WHERE exploration_id = ? AND user_id = ?')
    .get(req.params.id, req.user!.id) as Record<string, unknown> | undefined;

  res.json({
    exploration: serializeExploration(row),
    scenarios: scenarioRows.map((s) =>
      serializeScenario(s, eventsByScenario.get(s.id as string) || [])
    ),
    branches: branchRows.map((b) => ({
      id: b.id as string,
      explorationId: b.exploration_id as string,
      sourceScenarioId: b.source_scenario_id as string,
      targetScenarioId: b.target_scenario_id as string,
      forkPointEventId: (b.fork_point_event_id as string | null) ?? null,
      changedDecision: b.changed_decision as string,
      rationale: b.rationale as string,
      createdAt: b.created_at as string,
    })),
    echoes: echoRows.map((e) => ({
      id: e.id as string,
      explorationId: e.exploration_id as string,
      scenarioId: e.scenario_id as string,
      title: e.title as string,
      contextPrompt: e.context_prompt as string,
      transcript: e.transcript as string,
      emotionalTone: e.emotional_tone as string,
      durationSeconds: Number(e.duration_seconds),
      voicePitch: Number(e.voice_pitch),
      voiceRate: Number(e.voice_rate),
      playCount: Number(e.play_count),
      lastPlayedAt: (e.last_played_at as string | null) ?? null,
      generationSource: e.generation_source as string,
      createdAt: e.created_at as string,
    })),
    reflection: reflectionRow
      ? {
          id: reflectionRow.id as string,
          explorationId: reflectionRow.exploration_id as string,
          sharedLessons: parseJsonArray<string>(reflectionRow.shared_lessons_json),
          comparedOpportunities: parseJsonArray<{
            scenarioTitle: string;
            coreGain: string;
            conditionsRequired: string;
          }>(reflectionRow.compared_opportunities_json),
          comparedSacrifices: parseJsonArray<{
            scenarioTitle: string;
            coreCost: string;
            whoBearsIt: string;
          }>(reflectionRow.compared_sacrifices_json),
          potentialRegrets: parseJsonArray<string>(reflectionRow.potential_regrets_json),
          unresolvedQuestions: parseJsonArray<string>(reflectionRow.unresolved_questions_json),
          userNotes: reflectionRow.user_notes as string,
          emotionalResonance: reflectionRow.emotional_resonance as string,
          generationSource: reflectionRow.generation_source as string,
          updatedAt: reflectionRow.updated_at as string,
        }
      : null,
  });
});

// Update dilemma fields, follow-up answers, or saved flag
explorationsRouter.patch('/:id', (req, res) => {
  const parsed = updateDilemmaSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid update data.' });
    return;
  }

  const db = getDb();
  const existing = db
    .prepare('SELECT * FROM explorations WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user!.id) as Record<string, unknown> | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Exploration not found.' });
    return;
  }

  const d = parsed.data;
  const ts = nowIso();

  db.prepare(
    `UPDATE explorations SET
      title = ?,
      decision_question = ?,
      goals_json = ?,
      fears_json = ?,
      circumstances_json = ?,
      constraints_json = ?,
      known_facts_json = ?,
      assumptions_json = ?,
      follow_up_answers_json = ?,
      is_saved = ?,
      updated_at = ?
     WHERE id = ? AND user_id = ?`
  ).run(
    (d.title ?? existing.title) as string,
    (d.decisionQuestion ?? existing.decision_question) as string,
    d.goals ? JSON.stringify(d.goals) : (existing.goals_json as string),
    d.fears ? JSON.stringify(d.fears) : (existing.fears_json as string),
    d.circumstances ? JSON.stringify(d.circumstances) : (existing.circumstances_json as string),
    d.constraints ? JSON.stringify(d.constraints) : (existing.constraints_json as string),
    d.knownFacts ? JSON.stringify(d.knownFacts) : (existing.known_facts_json as string),
    d.assumptions ? JSON.stringify(d.assumptions) : (existing.assumptions_json as string),
    d.followUpAnswers ? JSON.stringify(d.followUpAnswers) : (existing.follow_up_answers_json as string),
    d.isSaved !== undefined ? (d.isSaved ? 1 : 0) : Number(existing.is_saved),
    ts,
    req.params.id,
    req.user!.id
  );

  const updated = db.prepare('SELECT * FROM explorations WHERE id = ?').get(req.params.id) as Record<
    string,
    unknown
  >;
  res.json({ exploration: serializeExploration(updated) });
});

// Step 2: Generate three parallel lives + initial Echo per future
explorationsRouter.post('/:id/generate-futures', async (req, res) => {
  const parsed = generateFuturesSchema.safeParse(req.body || {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid request body.' });
    return;
  }

  const db = getDb();
  const expRow = db
    .prepare('SELECT * FROM explorations WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user!.id) as Record<string, unknown> | undefined;

  if (!expRow) {
    res.status(404).json({ error: 'Exploration not found.' });
    return;
  }

  try {
    const existingCount = db
      .prepare('SELECT COUNT(*) AS cnt FROM scenarios WHERE exploration_id = ? AND user_id = ?')
      .get(req.params.id, req.user!.id) as { cnt: number };

    if (existingCount.cnt > 0) {
      res.status(409).json({
        error: 'Parallel lives have already been generated for this exploration. Use the Branch Engine to explore additional paths without overwriting existing timelines.',
      });
      return;
    }

    const followUpAnswers =
      parsed.data.followUpAnswers ??
      parseJsonArray<{ question: string; answer: string }>(expRow.follow_up_answers_json);

    const profile = getProfileContext(db, req.user!.id);
    const exp = serializeExploration(expRow);

    const { data, source } = await runThreeFuturesGeneration(
      {
        rawTranscript: exp.rawTranscript,
        decisionQuestion: exp.decisionQuestion,
        goals: exp.goals,
        fears: exp.fears,
        circumstances: exp.circumstances,
        constraints: exp.constraints,
        knownFacts: exp.knownFacts,
        assumptions: exp.assumptions,
        followUpAnswers,
      },
      profile,
      { allowLocalFallback: parsed.data.allowLocalFallback }
    );

    const createdScenarioIds: string[] = [];
    data.futures.forEach((future, idx) => {
      const sid = insertScenarioWithEvents(db, {
        explorationId: exp.id,
        userId: req.user!.id,
        slotIndex: future.slotIndex ?? idx + 1,
        scenario: future,
        source,
      });
      createdScenarioIds.push(sid);
    });

    // Generate one initial Echo for each of the 3 futures
    for (let idx = 0; idx < data.futures.length; idx++) {
      const future = data.futures[idx];
      const sid = createdScenarioIds[idx];
      const echoResult = await runEchoGeneration(
        {
          scenarioTitle: future.title,
          pivotalChoice: future.pivotalChoice,
          personaName: future.personaName,
          personaBackstory: future.personaBackstory,
          sacrifices: future.sacrifices,
          opportunities: future.opportunities,
          seedIndex: idx,
        },
        profile,
        { allowLocalFallback: parsed.data.allowLocalFallback }
      );

      db.prepare(
        `INSERT INTO echoes (
          id, exploration_id, scenario_id, user_id, title, context_prompt, transcript,
          emotional_tone, duration_seconds, voice_pitch, voice_rate, play_count,
          generation_source, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
      ).run(
        crypto.randomUUID(),
        exp.id,
        sid,
        req.user!.id,
        echoResult.data.title,
        'Initial arrival echo from this parallel life',
        echoResult.data.transcript,
        echoResult.data.emotionalTone,
        echoResult.data.durationSeconds,
        echoResult.data.voicePitch,
        echoResult.data.voiceRate,
        echoResult.source,
        nowIso()
      );
    }

    const ts = nowIso();
    db.prepare(
      `UPDATE explorations
       SET status = 'futures_generated', follow_up_answers_json = ?, updated_at = ?
       WHERE id = ? AND user_id = ?`
    ).run(JSON.stringify(followUpAnswers), ts, exp.id, req.user!.id);

    res.status(201).json({ ok: true, scenarioIds: createdScenarioIds, generationSource: source });
  } catch (err) {
    handleRouteError(res, err);
  }
});

explorationsRouter.delete('/:id', (req, res) => {
  const db = getDb();
  const result = db
    .prepare('DELETE FROM explorations WHERE id = ? AND user_id = ?')
    .run(req.params.id, req.user!.id);

  if (result.changes === 0) {
    res.status(404).json({ error: 'Exploration not found.' });
    return;
  }

  res.json({ ok: true });
});
