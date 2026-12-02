import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { AIProviderError } from '../ai/providers.js';
import { runFutureSelfConversation } from '../ai/workflows.js';
import { getDb, nowIso, parseJsonArray } from '../db/database.js';
import { requireAuth } from '../middleware/auth.js';
import { getProfileContext } from './helpers.js';

export const conversationsRouter = Router();
conversationsRouter.use(requireAuth);

const sendMessageSchema = z.object({
  content: z.string().trim().min(1, 'Message cannot be empty.').max(4000),
  inputMode: z.enum(['voice', 'text']).default('text'),
  allowLocalFallback: z.boolean().optional(),
});

// Get or auto-initialize conversation for a specific scenario
conversationsRouter.get('/scenario/:scenarioId', (req, res) => {
  const db = getDb();
  const userId = req.user!.id;

  const scenario = db
    .prepare('SELECT * FROM scenarios WHERE id = ? AND user_id = ?')
    .get(req.params.scenarioId, userId) as Record<string, unknown> | undefined;

  if (!scenario) {
    res.status(404).json({ error: 'Scenario not found.' });
    return;
  }

  let conv = db
    .prepare(
      'SELECT * FROM conversations WHERE scenario_id = ? AND user_id = ? ORDER BY created_at ASC LIMIT 1'
    )
    .get(req.params.scenarioId, userId) as Record<string, unknown> | undefined;

  if (!conv) {
    const convId = crypto.randomUUID();
    const ts = nowIso();
    db.prepare(
      `INSERT INTO conversations (id, exploration_id, scenario_id, user_id, title, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      convId,
      scenario.exploration_id as string,
      req.params.scenarioId,
      userId,
      `Dialogue with ${scenario.persona_name as string}`,
      ts,
      ts
    );

    // Seed an opening greeting grounded in the scenario's own backstory
    const greeting = `I'm glad you came to talk. In this hypothetical path—"${scenario.title as string}"—I chose: ${scenario.pivotal_choice as string}. ${scenario.persona_backstory as string} Remember, I'm only one possible reflection of where this leads, not a prediction. What do you want to ask me about living this life?`;

    db.prepare(
      `INSERT INTO messages (id, conversation_id, user_id, role, content, input_mode, generation_source, created_at)
       VALUES (?, ?, ?, 'future_self', ?, 'text', ?, ?)`
    ).run(crypto.randomUUID(), convId, userId, greeting, scenario.generation_source as string, ts);

    conv = db.prepare('SELECT * FROM conversations WHERE id = ?').get(convId) as Record<
      string,
      unknown
    >;
  }

  const messages = db
    .prepare('SELECT * FROM messages WHERE conversation_id = ? AND user_id = ? ORDER BY created_at ASC')
    .all(conv.id as string, userId) as Array<Record<string, unknown>>;

  res.json({
    conversation: {
      id: conv.id,
      explorationId: conv.exploration_id,
      scenarioId: conv.scenario_id,
      title: conv.title,
      createdAt: conv.created_at,
      updatedAt: conv.updated_at,
    },
    messages: messages.map((m) => ({
      id: m.id,
      conversationId: m.conversation_id,
      role: m.role,
      content: m.content,
      inputMode: m.input_mode,
      generationSource: m.generation_source,
      createdAt: m.created_at,
    })),
  });
});

// Send user message and generate Future Self reply
conversationsRouter.post('/:conversationId/messages', async (req, res) => {
  const parsed = sendMessageSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid message.' });
    return;
  }

  const db = getDb();
  const userId = req.user!.id;

  const conv = db
    .prepare('SELECT * FROM conversations WHERE id = ? AND user_id = ?')
    .get(req.params.conversationId, userId) as Record<string, unknown> | undefined;

  if (!conv) {
    res.status(404).json({ error: 'Conversation not found.' });
    return;
  }

  const scenario = db
    .prepare('SELECT * FROM scenarios WHERE id = ? AND user_id = ?')
    .get(conv.scenario_id as string, userId) as Record<string, unknown> | undefined;

  const exploration = db
    .prepare('SELECT * FROM explorations WHERE id = ? AND user_id = ?')
    .get(conv.exploration_id as string, userId) as Record<string, unknown> | undefined;

  if (!scenario || !exploration) {
    res.status(404).json({ error: 'Scenario context not found.' });
    return;
  }

  const events = db
    .prepare('SELECT timeframe_label, title, description FROM scenario_events WHERE scenario_id = ? ORDER BY sort_order ASC')
    .all(scenario.id as string) as Array<{ timeframe_label: string; title: string; description: string }>;

  const priorMessages = db
    .prepare('SELECT role, content FROM messages WHERE conversation_id = ? ORDER BY created_at ASC')
    .all(conv.id as string) as Array<{ role: string; content: string }>;

  try {
    const profile = getProfileContext(db, userId);
    const { data, source } = await runFutureSelfConversation(
      {
        decisionQuestion: exploration.decision_question as string,
        scenarioTitle: scenario.title as string,
        pivotalChoice: scenario.pivotal_choice as string,
        personaName: scenario.persona_name as string,
        personaBackstory: scenario.persona_backstory as string,
        personaVoiceStyle: scenario.persona_voice_style as string,
        events: events.map((e) => ({
          timeframeLabel: e.timeframe_label,
          title: e.title,
          description: e.description,
        })),
        opportunities: parseJsonArray<string>(scenario.opportunities_json),
        difficulties: parseJsonArray<string>(scenario.difficulties_json),
        sacrifices: parseJsonArray<string>(scenario.sacrifices_json),
        assumptions: parseJsonArray<string>(scenario.assumptions_json),
        history: priorMessages,
        userMessage: parsed.data.content,
      },
      profile,
      { allowLocalFallback: parsed.data.allowLocalFallback }
    );

    const userMsgId = crypto.randomUUID();
    const replyMsgId = crypto.randomUUID();
    const userTs = nowIso();
    const replyTs = new Date(Date.now() + 1).toISOString();

    db.prepare(
      `INSERT INTO messages (id, conversation_id, user_id, role, content, input_mode, audio_transcript, generation_source, created_at)
       VALUES (?, ?, ?, 'user', ?, ?, ?, 'user', ?)`
    ).run(
      userMsgId,
      conv.id as string,
      userId,
      parsed.data.content,
      parsed.data.inputMode,
      parsed.data.inputMode === 'voice' ? parsed.data.content : null,
      userTs
    );

    db.prepare(
      `INSERT INTO messages (id, conversation_id, user_id, role, content, input_mode, generation_source, created_at)
       VALUES (?, ?, ?, 'future_self', ?, 'voice', ?, ?)`
    ).run(replyMsgId, conv.id as string, userId, data.reply, source, replyTs);

    db.prepare('UPDATE conversations SET updated_at = ? WHERE id = ?').run(replyTs, conv.id as string);
    db.prepare('UPDATE explorations SET updated_at = ? WHERE id = ?').run(
      replyTs,
      exploration.id as string
    );

    res.status(201).json({
      userMessage: {
        id: userMsgId,
        conversationId: conv.id,
        role: 'user',
        content: parsed.data.content,
        inputMode: parsed.data.inputMode,
        generationSource: 'user',
        createdAt: userTs,
      },
      replyMessage: {
        id: replyMsgId,
        conversationId: conv.id,
        role: 'future_self',
        content: data.reply,
        inputMode: 'voice',
        generationSource: source,
        createdAt: replyTs,
      },
    });
  } catch (err) {
    if (err instanceof AIProviderError) {
      res.status(err.statusCode).json({ error: err.message, code: err.code });
      return;
    }
    console.error(err);
    res.status(500).json({ error: 'Failed to generate Future Self response.' });
  }
});
