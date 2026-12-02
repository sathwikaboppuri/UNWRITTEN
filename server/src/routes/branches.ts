import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { AIProviderError } from '../ai/providers.js';
import { runBranchGeneration, runEchoGeneration } from '../ai/workflows.js';
import { getDb, nowIso, parseJsonArray } from '../db/database.js';
import { requireAuth } from '../middleware/auth.js';
import { getProfileContext, insertScenarioWithEvents, serializeScenario } from './helpers.js';

export const branchesRouter = Router();
branchesRouter.use(requireAuth);

const createBranchSchema = z.object({
  explorationId: z.string().uuid(),
  sourceScenarioId: z.string().uuid(),
  forkPointEventId: z.string().uuid().nullable().optional(),
  changedDecision: z.string().trim().min(5, 'Describe the changed decision to fork.').max(600),
  rationale: z.string().trim().max(600).default(''),
  allowLocalFallback: z.boolean().optional(),
});

branchesRouter.post('/', async (req, res) => {
  const parsed = createBranchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid branch payload.' });
    return;
  }

  const db = getDb();
  const userId = req.user!.id;
  const { explorationId, sourceScenarioId, forkPointEventId, changedDecision, rationale } = parsed.data;

  const expRow = db
    .prepare('SELECT * FROM explorations WHERE id = ? AND user_id = ?')
    .get(explorationId, userId) as Record<string, unknown> | undefined;

  if (!expRow) {
    res.status(404).json({ error: 'Exploration not found.' });
    return;
  }

  const sourceRow = db
    .prepare('SELECT * FROM scenarios WHERE id = ? AND exploration_id = ? AND user_id = ?')
    .get(sourceScenarioId, explorationId, userId) as Record<string, unknown> | undefined;

  if (!sourceRow) {
    res.status(404).json({ error: 'Source scenario not found.' });
    return;
  }

  const sourceEvents = db
    .prepare('SELECT * FROM scenario_events WHERE scenario_id = ? AND user_id = ? ORDER BY sort_order ASC')
    .all(sourceScenarioId, userId) as Array<Record<string, unknown>>;

  const forkEvent = forkPointEventId
    ? sourceEvents.find((ev) => ev.id === forkPointEventId)
    : undefined;

  try {
    const profile = getProfileContext(db, userId);
    const { data, source } = await runBranchGeneration(
      {
        decisionQuestion: expRow.decision_question as string,
        knownFacts: parseJsonArray<string>(expRow.known_facts_json),
        sourceScenario: {
          title: sourceRow.title as string,
          pivotalChoice: sourceRow.pivotal_choice as string,
          personaBackstory: sourceRow.persona_backstory as string,
          events: sourceEvents.map((e) => ({
            timeframeLabel: e.timeframe_label as string,
            title: e.title as string,
            description: e.description as string,
          })),
        },
        forkPointLabel: forkEvent
          ? `${forkEvent.timeframe_label}: ${forkEvent.title}`
          : undefined,
        changedDecision,
        rationale,
      },
      profile,
      { allowLocalFallback: parsed.data.allowLocalFallback }
    );

    const branchId = crypto.randomUUID();
    const countRow = db
      .prepare('SELECT COUNT(*) AS cnt FROM scenarios WHERE exploration_id = ?')
      .get(explorationId) as { cnt: number };

    // Insert brand-new scenario WITHOUT mutating sourceRow
    const targetScenarioId = insertScenarioWithEvents(db, {
      explorationId,
      userId,
      parentScenarioId: sourceScenarioId,
      branchId,
      slotIndex: Number(countRow.cnt) + 1,
      scenario: data.scenario,
      source,
    });

    const ts = nowIso();
    db.prepare(
      `INSERT INTO branches (
        id, exploration_id, user_id, source_scenario_id, target_scenario_id,
        fork_point_event_id, changed_decision, rationale, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      branchId,
      explorationId,
      userId,
      sourceScenarioId,
      targetScenarioId,
      forkPointEventId ?? null,
      changedDecision,
      rationale || data.branchSummary,
      ts
    );

    // Also generate a distinct Echo for the branched reality
    const echoRes = await runEchoGeneration(
      {
        scenarioTitle: data.scenario.title,
        pivotalChoice: data.scenario.pivotalChoice,
        personaName: data.scenario.personaName,
        personaBackstory: data.scenario.personaBackstory,
        sacrifices: data.scenario.sacrifices,
        opportunities: data.scenario.opportunities,
        contextPrompt: `You chose to alter the path by: ${changedDecision}`,
        seedIndex: Number(countRow.cnt),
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
      explorationId,
      targetScenarioId,
      userId,
      echoRes.data.title,
      `Branch echo: ${changedDecision}`,
      echoRes.data.transcript,
      echoRes.data.emotionalTone,
      echoRes.data.durationSeconds,
      echoRes.data.voicePitch,
      echoRes.data.voiceRate,
      echoRes.source,
      ts
    );

    db.prepare('UPDATE explorations SET updated_at = ? WHERE id = ?').run(ts, explorationId);

    const newScenarioRow = db
      .prepare('SELECT * FROM scenarios WHERE id = ?')
      .get(targetScenarioId) as Record<string, unknown>;
    const newEvents = db
      .prepare('SELECT * FROM scenario_events WHERE scenario_id = ? ORDER BY sort_order ASC')
      .all(targetScenarioId) as Array<Record<string, unknown>>;

    res.status(201).json({
      branch: {
        id: branchId,
        explorationId,
        sourceScenarioId,
        targetScenarioId,
        forkPointEventId: forkPointEventId ?? null,
        changedDecision,
        rationale: rationale || data.branchSummary,
        createdAt: ts,
      },
      scenario: serializeScenario(newScenarioRow, newEvents),
    });
  } catch (err) {
    if (err instanceof AIProviderError) {
      res.status(err.statusCode).json({ error: err.message, code: err.code });
      return;
    }
    console.error(err);
    res.status(500).json({ error: 'Failed to create alternate reality branch.' });
  }
});
