import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { nowIso, parseJsonArray } from '../db/database.js';
import type { FutureScenarioOutput, GenerationSource } from '../ai/types.js';
import type { ProfileContext } from '../ai/workflows.js';

export function getProfileContext(db: DatabaseSync, userId: string): ProfileContext {
  const row = db
    .prepare('SELECT display_name, life_stage, location, core_values_json FROM profiles WHERE user_id = ?')
    .get(userId) as
    | {
        display_name: string;
        life_stage: string;
        location: string;
        core_values_json: string;
      }
    | undefined;

  return {
    displayName: row?.display_name || 'Explorer',
    lifeStage: row?.life_stage || '',
    location: row?.location || '',
    coreValues: parseJsonArray<string>(row?.core_values_json),
  };
}

export function serializeExploration(row: Record<string, unknown>) {
  return {
    id: row.id as string,
    userId: row.user_id as string,
    title: row.title as string,
    rawTranscript: row.raw_transcript as string,
    summary: row.summary as string,
    status: row.status as string,
    decisionQuestion: row.decision_question as string,
    goals: parseJsonArray<string>(row.goals_json),
    fears: parseJsonArray<string>(row.fears_json),
    circumstances: parseJsonArray<string>(row.circumstances_json),
    constraints: parseJsonArray<string>(row.constraints_json),
    knownFacts: parseJsonArray<string>(row.known_facts_json),
    assumptions: parseJsonArray<string>(row.assumptions_json),
    followUpQuestions: parseJsonArray<string>(row.follow_up_questions_json),
    followUpAnswers: parseJsonArray<{ question: string; answer: string }>(row.follow_up_answers_json),
    generationSource: row.generation_source as string,
    isSaved: Boolean(row.is_saved),
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}

export function serializeScenario(
  row: Record<string, unknown>,
  events: Array<Record<string, unknown>> = []
) {
  return {
    id: row.id as string,
    explorationId: row.exploration_id as string,
    userId: row.user_id as string,
    parentScenarioId: (row.parent_scenario_id as string | null) ?? null,
    branchId: (row.branch_id as string | null) ?? null,
    slotIndex: Number(row.slot_index),
    title: row.title as string,
    tagline: row.tagline as string,
    pivotalChoice: row.pivotal_choice as string,
    horizonYears: Number(row.horizon_years),
    tone: row.tone as string,
    personaName: row.persona_name as string,
    personaVoiceStyle: row.persona_voice_style as string,
    personaBackstory: row.persona_backstory as string,
    opportunities: parseJsonArray<string>(row.opportunities_json),
    difficulties: parseJsonArray<string>(row.difficulties_json),
    sacrifices: parseJsonArray<string>(row.sacrifices_json),
    knownFacts: parseJsonArray<string>(row.known_facts_json),
    assumptions: parseJsonArray<string>(row.assumptions_json),
    generationSource: row.generation_source as string,
    isSaved: Boolean(row.is_saved),
    createdAt: row.created_at as string,
    events: events.map(serializeScenarioEvent),
  };
}

export function serializeScenarioEvent(row: Record<string, unknown>) {
  return {
    id: row.id as string,
    scenarioId: row.scenario_id as string,
    yearOffset: Number(row.year_offset),
    timeframeLabel: row.timeframe_label as string,
    title: row.title as string,
    description: row.description as string,
    category: row.category as string,
    emotionalWeight: row.emotional_weight as string,
    isMilestone: Boolean(row.is_milestone),
    isAssumption: Boolean(row.is_assumption),
    sortOrder: Number(row.sort_order),
  };
}

export function insertScenarioWithEvents(
  db: DatabaseSync,
  params: {
    explorationId: string;
    userId: string;
    parentScenarioId?: string | null;
    branchId?: string | null;
    slotIndex: number;
    scenario: FutureScenarioOutput;
    source: GenerationSource;
  }
): string {
  const scenarioId = crypto.randomUUID();
  const createdAt = nowIso();

  db.prepare(
    `INSERT INTO scenarios (
      id, exploration_id, user_id, parent_scenario_id, branch_id, slot_index,
      title, tagline, pivotal_choice, horizon_years, tone,
      persona_name, persona_voice_style, persona_backstory,
      opportunities_json, difficulties_json, sacrifices_json,
      known_facts_json, assumptions_json, generation_source, is_saved, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`
  ).run(
    scenarioId,
    params.explorationId,
    params.userId,
    params.parentScenarioId ?? null,
    params.branchId ?? null,
    params.slotIndex,
    params.scenario.title,
    params.scenario.tagline,
    params.scenario.pivotalChoice,
    params.scenario.horizonYears,
    params.scenario.tone,
    params.scenario.personaName,
    params.scenario.personaVoiceStyle,
    params.scenario.personaBackstory,
    JSON.stringify(params.scenario.opportunities),
    JSON.stringify(params.scenario.difficulties),
    JSON.stringify(params.scenario.sacrifices),
    JSON.stringify(params.scenario.knownFacts),
    JSON.stringify(params.scenario.assumptions),
    params.source,
    createdAt
  );

  const insertEvent = db.prepare(
    `INSERT INTO scenario_events (
      id, scenario_id, user_id, year_offset, timeframe_label, title, description,
      category, emotional_weight, is_milestone, is_assumption, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  params.scenario.events.forEach((ev, idx) => {
    insertEvent.run(
      crypto.randomUUID(),
      scenarioId,
      params.userId,
      ev.yearOffset,
      ev.timeframeLabel,
      ev.title,
      ev.description,
      ev.category,
      ev.emotionalWeight,
      ev.isMilestone ? 1 : 0,
      ev.isAssumption ? 1 : 0,
      idx
    );
  });

  return scenarioId;
}
