import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, test } from 'node:test';
import { getDb, setDbForTesting } from './db/database.js';
import { createApp } from './index.js';

let server: http.Server;
let baseUrl = '';

class CookieJar {
  private cookies = new Map<string, string>();

  capture(res: Response) {
    const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
    for (const raw of setCookies) {
      const [pair] = raw.split(';');
      const eq = pair.indexOf('=');
      if (eq > 0) {
        const name = pair.slice(0, eq).trim();
        const val = pair.slice(eq + 1).trim();
        if (!val) this.cookies.delete(name);
        else this.cookies.set(name, val);
      }
    }
  }

  header(): string {
    return Array.from(this.cookies.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join('; ');
  }
}

async function api(
  jar: CookieJar,
  path: string,
  opts: { method?: string; body?: unknown } = {}
) {
  const headers: Record<string, string> = {};
  const cookieHeader = jar.header();
  if (cookieHeader) headers.cookie = cookieHeader;
  if (opts.body !== undefined) headers['content-type'] = 'application/json';

  const res = await fetch(`${baseUrl}${path}`, {
    method: opts.method || 'GET',
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  jar.capture(res);
  const data = await res.json();
  return { status: res.status, data };
}

before(async () => {
  const memDb = getDb(':memory:');
  setDbForTesting(memDb);
  const app = createApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        baseUrl = `http://127.0.0.1:${addr.port}`;
      }
      resolve();
    });
  });
});

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

test('UNWRITTEN complete end-to-end journey & access control enforcement', async () => {
  const userAJar = new CookieJar();
  const userBJar = new CookieJar();

  // 1. Unauthenticated access rejected
  const unauth = await api(userAJar, '/api/explorations');
  assert.equal(unauth.status, 401);

  // 2. Sign up User A & User B
  const signupA = await api(userAJar, '/api/auth/signup', {
    method: 'POST',
    body: { email: 'maya@example.com', password: 'password123', displayName: 'Maya' },
  });
  assert.equal(signupA.status, 201);
  assert.equal(signupA.data.user.profile.displayName, 'Maya');

  const signupB = await api(userBJar, '/api/auth/signup', {
    method: 'POST',
    body: { email: 'other@example.com', password: 'password123', displayName: 'Other' },
  });
  assert.equal(signupB.status, 201);

  // 3. Logout and Login User A
  const logoutA = await api(userAJar, '/api/auth/logout', { method: 'POST' });
  assert.equal(logoutA.status, 200);
  const meAfterLogout = await api(userAJar, '/api/auth/me');
  assert.equal(meAfterLogout.status, 401);

  const loginA = await api(userAJar, '/api/auth/login', {
    method: 'POST',
    body: { email: 'maya@example.com', password: 'password123' },
  });
  assert.equal(loginA.status, 200);

  // 4. Update Profile
  const profUpd = await api(userAJar, '/api/profile', {
    method: 'PUT',
    body: {
      displayName: 'Maya Lin',
      bio: 'Architect weighing relocation',
      lifeStage: 'Mid-career pivot',
      location: 'Toronto',
      coreValues: ['Autonomy', 'Family'],
      voicePreference: 'default',
    },
  });
  assert.equal(profUpd.status, 200);
  assert.equal(profUpd.data.profile.displayName, 'Maya Lin');

  // 5. Analyze Dilemma (with explicit allowLocalFallback when no AI API key is set in test env)
  const analyzeRes = await api(userAJar, '/api/explorations/analyze', {
    method: 'POST',
    body: {
      transcript:
        'I received a climate-tech leadership offer in Berlin, but moving means leaving my aging parents and stable routine in Toronto for at least two years.',
      allowLocalFallback: true,
    },
  });
  assert.equal(analyzeRes.status, 201);
  const expId = analyzeRes.data.exploration.id;
  assert.ok(expId);
  assert.ok(analyzeRes.data.exploration.followUpQuestions.length >= 2);

  // 6. Generate 3 Parallel Futures
  const genRes = await api(userAJar, `/api/explorations/${expId}/generate-futures`, {
    method: 'POST',
    body: {
      followUpAnswers: [
        {
          question: analyzeRes.data.exploration.followUpQuestions[0],
          answer: 'I want growth without abandoning my parents during health transitions.',
        },
      ],
      allowLocalFallback: true,
    },
  });
  assert.equal(genRes.status, 201);
  assert.equal(genRes.data.scenarioIds.length, 3);

  // 7. Fetch full bundle and verify 3 scenarios + 3 echoes
  const bundleRes = await api(userAJar, `/api/explorations/${expId}`);
  assert.equal(bundleRes.status, 200);
  assert.equal(bundleRes.data.scenarios.length, 3);
  assert.equal(bundleRes.data.echoes.length, 3);

  const firstScenario = bundleRes.data.scenarios[0];
  const originalTitle = firstScenario.title;
  const originalEventCount = firstScenario.events.length;

  // 8. Access Control Check: User B cannot read User A's exploration or scenario
  const hijackExp = await api(userBJar, `/api/explorations/${expId}`);
  assert.equal(hijackExp.status, 404);
  const hijackScenario = await api(userBJar, `/api/scenarios/${firstScenario.id}`);
  assert.equal(hijackScenario.status, 404);

  // 9. Save Future
  const saveFuture = await api(userAJar, `/api/scenarios/${firstScenario.id}/save`, {
    method: 'PATCH',
    body: { isSaved: true },
  });
  assert.equal(saveFuture.status, 200);
  assert.equal(saveFuture.data.isSaved, true);

  // 10. Meet Future Self & Converse
  const convRes = await api(userAJar, `/api/conversations/scenario/${firstScenario.id}`);
  assert.equal(convRes.status, 200);
  const convId = convRes.data.conversation.id;
  assert.equal(convRes.data.messages.length, 1);

  const msgRes = await api(userAJar, `/api/conversations/${convId}/messages`, {
    method: 'POST',
    body: {
      content: 'What was the hardest thing you gave up in Year 1?',
      inputMode: 'voice',
      allowLocalFallback: true,
    },
  });
  assert.equal(msgRes.status, 201);
  assert.equal(msgRes.data.replyMessage.role, 'future_self');

  // 11. Reality Branch Engine: create fork WITHOUT mutating parent
  const branchRes = await api(userAJar, '/api/branches', {
    method: 'POST',
    body: {
      explorationId: expId,
      sourceScenarioId: firstScenario.id,
      forkPointEventId: firstScenario.events[0]?.id || null,
      changedDecision: 'Negotiate 6 months remote from Toronto before moving to Berlin',
      rationale: 'Keep family closeness while testing team chemistry',
      allowLocalFallback: true,
    },
  });
  assert.equal(branchRes.status, 201);
  assert.equal(branchRes.data.scenario.parentScenarioId, firstScenario.id);

  // Verify original scenario was preserved intact
  const parentCheck = await api(userAJar, `/api/scenarios/${firstScenario.id}`);
  assert.equal(parentCheck.data.scenario.title, originalTitle);
  assert.equal(parentCheck.data.scenario.events.length, originalEventCount);

  // 12. Echoes: generate & mark played
  const echoGen = await api(userAJar, '/api/echoes/generate', {
    method: 'POST',
    body: {
      scenarioId: branchRes.data.scenario.id,
      contextPrompt: 'Calling after the remote trial succeeded',
      allowLocalFallback: true,
    },
  });
  assert.equal(echoGen.status, 201);

  const echoPlayed = await api(userAJar, `/api/echoes/${echoGen.data.echo.id}/played`, {
    method: 'POST',
  });
  assert.equal(echoPlayed.status, 200);
  assert.equal(echoPlayed.data.playCount, 1);

  // 13. Regret Mirror & Reflection Notes
  const mirrorRes = await api(userAJar, `/api/reflections/${expId}/generate`, {
    method: 'POST',
    body: { allowLocalFallback: true },
  });
  assert.equal(mirrorRes.status, 200);
  assert.ok(mirrorRes.data.reflection.sharedLessons.length >= 2);
  assert.ok(mirrorRes.data.reflection.comparedOpportunities.length >= 4);

  const notesRes = await api(userAJar, `/api/reflections/${expId}/notes`, {
    method: 'PUT',
    body: { userNotes: 'I will propose the 6-month remote bridge before committing.' },
  });
  assert.equal(notesRes.status, 200);

  // 14. Return later & check Dashboard persistence
  const dashRes = await api(userAJar, '/api/explorations');
  assert.equal(dashRes.status, 200);
  assert.equal(dashRes.data.explorations.length, 1);
  assert.equal(dashRes.data.explorations[0].scenarioCount, 4);
  assert.equal(dashRes.data.explorations[0].branchCount, 1);
  assert.equal(dashRes.data.savedFutures.length, 1);

  // 15. Password recovery flow
  const forgotRes = await api(userAJar, '/api/auth/forgot-password', {
    method: 'POST',
    body: { email: 'maya@example.com' },
  });
  assert.equal(forgotRes.status, 200);
  assert.ok(forgotRes.data.devResetToken);

  const resetRes = await api(userAJar, '/api/auth/reset-password', {
    method: 'POST',
    body: { token: forgotRes.data.devResetToken, newPassword: 'newpassword456' },
  });
  assert.equal(resetRes.status, 200);

  const loginNew = await api(userAJar, '/api/auth/login', {
    method: 'POST',
    body: { email: 'maya@example.com', password: 'newpassword456' },
  });
  assert.equal(loginNew.status, 200);

  // 16. Account Deletion
  const delRes = await api(userAJar, '/api/profile', { method: 'DELETE' });
  assert.equal(delRes.status, 200);
  const meAfterDelete = await api(userAJar, '/api/auth/me');
  assert.equal(meAfterDelete.status, 401);
});
