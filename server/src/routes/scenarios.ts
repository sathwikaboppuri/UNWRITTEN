import { Router } from 'express';
import { z } from 'zod';
import { getDb, nowIso } from '../db/database.js';
import { requireAuth } from '../middleware/auth.js';
import { serializeScenario } from './helpers.js';

export const scenariosRouter = Router();
scenariosRouter.use(requireAuth);

const toggleSaveSchema = z.object({
  isSaved: z.boolean(),
});

scenariosRouter.get('/:id', (req, res) => {
  const db = getDb();
  const row = db
    .prepare('SELECT * FROM scenarios WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user!.id) as Record<string, unknown> | undefined;

  if (!row) {
    res.status(404).json({ error: 'Scenario not found.' });
    return;
  }

  const events = db
    .prepare('SELECT * FROM scenario_events WHERE scenario_id = ? AND user_id = ? ORDER BY sort_order ASC')
    .all(req.params.id, req.user!.id) as Array<Record<string, unknown>>;

  res.json({ scenario: serializeScenario(row, events) });
});

scenariosRouter.patch('/:id/save', (req, res) => {
  const parsed = toggleSaveSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Boolean isSaved field is required.' });
    return;
  }

  const db = getDb();
  const row = db
    .prepare('SELECT id, exploration_id FROM scenarios WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user!.id) as { id: string; exploration_id: string } | undefined;

  if (!row) {
    res.status(404).json({ error: 'Scenario not found.' });
    return;
  }

  db.prepare('UPDATE scenarios SET is_saved = ? WHERE id = ? AND user_id = ?').run(
    parsed.data.isSaved ? 1 : 0,
    req.params.id,
    req.user!.id
  );
  db.prepare('UPDATE explorations SET updated_at = ? WHERE id = ?').run(
    nowIso(),
    row.exploration_id
  );

  res.json({ ok: true, isSaved: parsed.data.isSaved });
});
