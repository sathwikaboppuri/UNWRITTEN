import fs from 'node:fs';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet/module';
import { config } from './config.js';
import { getDb } from './db/database.js';
import { authRouter } from './routes/auth.js';
import { branchesRouter } from './routes/branches.js';
import { conversationsRouter } from './routes/conversations.js';
import { echoesRouter } from './routes/echoes.js';
import { explorationsRouter } from './routes/explorations.js';
import { profileRouter } from './routes/profile.js';
import { reflectionsRouter } from './routes/reflections.js';
import { scenariosRouter } from './routes/scenarios.js';
import { systemRouter } from './routes/system.js';

export function createApp() {
  getDb();

  const app = express();
  app.use(
    helmet({
      contentSecurityPolicy: false,
    })
  );
  app.use(
    cors({
      origin: config.clientOrigin,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  app.use('/api/system', systemRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/profile', profileRouter);
  app.use('/api/explorations', explorationsRouter);
  app.use('/api/scenarios', scenariosRouter);
  app.use('/api/branches', branchesRouter);
  app.use('/api/conversations', conversationsRouter);
  app.use('/api/echoes', echoesRouter);
  app.use('/api/reflections', reflectionsRouter);

  // Serve built client in production if present
  const clientDist = path.join(config.rootDir, 'client', 'dist');
  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get(/^(?!\/api).*/, (_req, res) => {
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  return app;
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]).endsWith(path.join('src', 'index.ts')) ||
  process.argv[1] && path.resolve(process.argv[1]).endsWith(path.join('dist', 'index.js'));

if (isDirectRun) {
  const app = createApp();
  app.listen(config.port, () => {
    console.log(`UNWRITTEN API listening on http://localhost:${config.port}`);
    console.log(
      `AI Provider: ${config.activeAIProvider} | Local Fallback Allowed: ${config.allowLocalSynthesisFallback}`
    );
  });
}
