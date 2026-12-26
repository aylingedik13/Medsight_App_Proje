import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.ts';
import { createMemoryStore } from '../src/identity/memory-store.ts';
import { createIdentityService } from '../src/identity/service.ts';
import { createMockSmsAdapter } from '../src/identity/sms.ts';
import { createCostService } from '../src/privacy/cost-service.ts';
import { createStudyService } from '../src/study/service.ts';

const device = 'device-study-001';
const lecture =
  'Kalp dört odacıktan oluşur. Kritik sınav noktası kapakların yönüdür. Klinik ipucu: nabız düzensizliği ritim sorusudur.';

function registerBody(overrides: Record<string, unknown> = {}) {
  return {
    email: 'ayse@example.com',
    password: 'GucluParola1',
    username: 'ayse_med',
    displayName: 'Ayşe Yılmaz',
    declaredRole: 'student',
    branch: 'nursing',
    adultConfirmed: true,
    deviceId: device,
    ...overrides,
  };
}

function pdfBase64(body: string, extra = ''): string {
  const raw = `%PDF-1.4
2 0 obj << /Type /Pages /Count 1 /Kids [3 0 R] >> endobj
3 0 obj << /Type /Page /Parent 2 0 R >> endobj
(${body})
${extra}
%%EOF`;
  return Buffer.from(raw, 'latin1').toString('base64');
}

async function waitForJob(
  app: Awaited<ReturnType<typeof buildApp>>,
  token: string,
  jobId: string,
): Promise<{ status: string; summaryId?: string; error?: string; reason?: string }> {
  for (let i = 0; i < 20; i += 1) {
    const response = await app.inject({
      method: 'GET',
      url: `/study/jobs/${jobId}`,
      headers: { authorization: `Bearer ${token}` },
    });
    const body = response.json() as { status: string; summaryId?: string; error?: string; reason?: string };
    if (body.status === 'done' || body.status === 'failed' || body.status === 'cancelled') {
      return body;
    }
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  throw new Error('İş zamanında bitmedi');
}

describe('Faz 11 ders notu özeti', () => {
  const apps: Array<Awaited<ReturnType<typeof buildApp>>> = [];

  afterEach(async () => {
    await Promise.all(apps.splice(0).map((app) => app.close()));
  });

  async function setup() {
    const identity = createIdentityService(createMemoryStore(), createMockSmsAdapter());
    const cost = createCostService({ appEnv: 'development', paidFeaturesEnabled: false, capUsd: 5 });
    const study = createStudyService({ identity, cost, jobDelayMs: 15 });
    const app = await buildApp({
      pingDatabase: async () => true,
      pingRedis: async () => true,
      identity,
      cost,
      study,
    });
    apps.push(app);
    const registered = await app.inject({ method: 'POST', url: '/auth/register/email', payload: registerBody() });
    const token = registered.json().tokens.accessToken as string;
    return { app, token, identity, study };
  }

  it('PDF özetini kuyrukta üretir ve kartları sahibine verir', async () => {
    const { app, token } = await setup();
    const started = await app.inject({
      method: 'POST',
      url: '/study/jobs',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: 1,
        filename: 'kalp.pdf',
        mime: 'application/pdf',
        contentBase64: pdfBase64(lecture),
        title: 'Kalp',
      },
    });
    expect(started.statusCode).toBe(202);
    const job = await waitForJob(app, token, started.json().id as string);
    expect(job.status).toBe('done');
    const summary = await app.inject({
      method: 'GET',
      url: `/study/summaries/${job.summaryId}`,
      headers: { authorization: `Bearer ${token}` },
    });
    expect(summary.statusCode).toBe(200);
    expect(summary.json().items.length).toBeGreaterThan(0);
    expect(summary.json().cards.length).toBeGreaterThan(0);
    const today = await app.inject({
      method: 'GET',
      url: '/study/review-today',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(today.json().dueCount).toBeGreaterThan(0);
    expect(today.json().reminderEnabled).toBe(true);
  });

  it('oturumsuz isteği ve başka kullanıcının özetini reddeder', async () => {
    const { app, token } = await setup();
    const anon = await app.inject({ method: 'GET', url: '/study/summaries' });
    expect(anon.statusCode).toBe(401);
    const started = await app.inject({
      method: 'POST',
      url: '/study/jobs',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: 1,
        filename: 'kalp.txt',
        mime: 'text/plain',
        text: lecture,
      },
    });
    const job = await waitForJob(app, token, started.json().id as string);
    const other = await app.inject({
      method: 'POST',
      url: '/auth/register/email',
      payload: registerBody({
        email: 'bora@example.com',
        username: 'bora_med',
        displayName: 'Bora',
      }),
    });
    const stolen = await app.inject({
      method: 'GET',
      url: `/study/summaries/${job.summaryId}`,
      headers: { authorization: `Bearer ${other.json().tokens.accessToken as string}` },
    });
    expect(stolen.statusCode).toBe(404);
  });

  it('parolalı PDF ve iş iptalini işler', async () => {
    const { app, token } = await setup();
    const locked = await app.inject({
      method: 'POST',
      url: '/study/jobs',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: 1,
        filename: 'kilit.pdf',
        mime: 'application/pdf',
        contentBase64: pdfBase64(lecture, '/Encrypt 9 0 R'),
      },
    });
    const failed = await waitForJob(app, token, locked.json().id as string);
    expect(failed.status).toBe('failed');
    expect(failed.reason).toBe('encrypted');

    const identity = createIdentityService(createMemoryStore(), createMockSmsAdapter());
    const cost = createCostService({ appEnv: 'development', paidFeaturesEnabled: false, capUsd: 5 });
    const delayed = createStudyService({ identity, cost, jobDelayMs: 80 });
    const delayedApp = await buildApp({
      pingDatabase: async () => true,
      pingRedis: async () => true,
      identity,
      cost,
      study: delayed,
    });
    apps.push(delayedApp);
    const registered = await delayedApp.inject({
      method: 'POST',
      url: '/auth/register/email',
      payload: registerBody({ email: 'can@example.com', username: 'can_med' }),
    });
    const delayedToken = registered.json().tokens.accessToken as string;
    const started = await delayedApp.inject({
      method: 'POST',
      url: '/study/jobs',
      headers: { authorization: `Bearer ${delayedToken}` },
      payload: { schema_version: 1, filename: 'kalp.txt', mime: 'text/plain', text: lecture },
    });
    const cancelled = await delayedApp.inject({
      method: 'POST',
      url: `/study/jobs/${started.json().id as string}/cancel`,
      headers: { authorization: `Bearer ${delayedToken}` },
    });
    expect(cancelled.statusCode).toBe(200);
    const job = await waitForJob(delayedApp, delayedToken, started.json().id as string);
    expect(job.status).toBe('cancelled');
  });

  it('hatırlatıcıyı kapatır, kartı tekrarlar ve nottan sınav üretir', async () => {
    const { app, token } = await setup();
    const started = await app.inject({
      method: 'POST',
      url: '/study/jobs',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, filename: 'kalp.txt', mime: 'text/plain', text: lecture },
    });
    await waitForJob(app, token, started.json().id as string);
    const reminder = await app.inject({
      method: 'POST',
      url: '/study/reminder',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, enabled: false },
    });
    expect(reminder.json().reminderEnabled).toBe(false);
    const cards = await app.inject({
      method: 'GET',
      url: '/study/cards',
      headers: { authorization: `Bearer ${token}` },
    });
    const cardId = cards.json().cards[0].id as string;
    const reviewed = await app.inject({
      method: 'POST',
      url: `/study/cards/${cardId}/review`,
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, remembered: true },
    });
    expect(reviewed.statusCode).toBe(200);
    const quiz = await app.inject({
      method: 'POST',
      url: '/study/quiz',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, noteText: lecture, sceneMarkers: ['Aort'] },
    });
    expect(quiz.json().cards.length).toBeGreaterThan(0);
    const term = await app.inject({
      method: 'POST',
      url: '/study/term',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, term: 'Kalp', context: lecture },
    });
    expect(term.json().found).toBe(true);
  });
});
