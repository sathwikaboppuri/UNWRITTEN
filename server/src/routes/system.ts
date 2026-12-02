import { Router } from 'express';
import { getSystemStatus } from '../config.js';

export const systemRouter = Router();

systemRouter.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'unwritten-api', timestamp: new Date().toISOString() });
});

systemRouter.get('/status', (_req, res) => {
  res.json(getSystemStatus());
});
