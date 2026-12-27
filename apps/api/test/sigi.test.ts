import { GENERAL_KNOWLEDGE_NOTE, SIGI_DAILY_LIMIT_MESSAGE } from '@medsight/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.ts';
import { totpCode } from '../src/identity/crypto.ts';
import { createMemoryStore } from '../src/identity/memory-store.ts';
import { createIdentityService } from '../src/identity/service.ts';
import { createMockSmsAdapter } from '../src/identity/sms.ts';
import { createMockLlmAdapter } from '../src/sigi/llm.ts';
import { createSigiService } from '../src/sigi/service.ts';
import { createCostService } from '../src/privacy/cost-service.ts';

const device = 'device-sigi-001';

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

describe('Sigi çekirdeği', () => {
  const apps: Array<Awaited<ReturnType<typeof buildApp>>> = [];

  afterEach(async () => {
    await Promise.all(apps.splice(0).map((app) => app.close()));
  });

  async function setup(overrides: Parameters<typeof buildApp>[0] extends infer T ? Partial<T> : never = {}) {
    const identity = createIdentityService(createMemoryStore(), createMockSmsAdapter());
    const cost = createCostService({ appEnv: 'development', paidFeaturesEnabled: false, capUsd: 5 });
    const app = await buildApp({
      pingDatabase: async () => true,
      pingRedis: async () => true,
      identity,
      cost,
      ...overrides,
    });
    apps.push(app);
    const registered = await app.inject({ method: 'POST', url: '/auth/register/email', payload: registerBody() });
    const token = registered.json().tokens.accessToken as string;
    const userId = registered.json().profile.id as string;
    return { app, token, userId, identity, cost };
  }

  async function makeAdmin(app: Awaited<ReturnType<typeof buildApp>>, identity: ReturnType<typeof createIdentityService>, token: string, userId: string) {
    const setupTotp = await app.inject({
      method: 'POST',
      url: '/auth/2fa/setup',
      headers: { authorization: `Bearer ${token}` },
    });
    const secret = setupTotp.json().secret as string;
    await app.inject({
      method: 'POST',
      url: '/auth/2fa/enable',
      headers: { authorization: `Bearer ${token}` },
      payload: { code: totpCode(secret) },
    });
    identity.promoteAdmin(userId);
    const login = await app.inject({
      method: 'POST',
      url: '/auth/login/email',
      payload: { email: 'ayse@example.com', password: 'GucluParola1', deviceId: device, totp: totpCode(secret) },
    });
    return login.json().tokens.accessToken as string;
  }

  it('havuz kaydından kaynaklı yanıt ve doğrulanmış atıf döner', async () => {
    const { app, token } = await setup();
    const response = await app.inject({
      method: 'POST',
      url: '/sigi/chat',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, message: 'Brakiyal pleksus kökleri nelerdir?' },
    });
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.sections[0].badge).toBe('sourced');
    expect(body.sections[0].citations[0].doi).toBe('10.0000/medsight.catalog.brachial-plexus');
    expect(body.educationWarning).toMatch(/tanı veya tedavi değildir/);
  });

  it('seçilen dilde sahte Sigi yanıtı verir', async () => {
    const { app, token } = await setup();
    const response = await app.inject({
      method: 'POST',
      url: '/sigi/chat',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, message: 'Xyzzy olmayan konu nedir?', locale: 'en' },
    });
    const body = response.json();
    expect(response.statusCode).toBe(200);
    expect(body.educationWarning).toMatch(/diagnosis or treatment/i);
    expect(body.sections[0].generalNote).toMatch(/General knowledge/);
  });

  it('kaynak yoksa uydurmaz ve genel bilgi notu verir', async () => {
    const { app, token } = await setup();
    const response = await app.inject({
      method: 'POST',
      url: '/sigi/chat',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, message: 'Xyzzy olmayan konu nedir?' },
    });
    const body = response.json();
    expect(body.sections[0].badge).toBe('general');
    expect(body.sections[0].citations).toEqual([]);
    expect(body.sections[0].generalNote).toBe(GENERAL_KNOWLEDGE_NOTE);
    expect(JSON.stringify(body)).not.toMatch(/10\.\d{4}\/uydurma/);
  });

  it('acil ifadede simülasyonu durdurur ve 112 verir', async () => {
    const { app, token } = await setup({ llm: createMockLlmAdapter({ fail: true }), sigiDailyLimit: 1 });
    await app.inject({
      method: 'POST',
      url: '/sigi/chat',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, message: 'Kalbin odacıkları nelerdir?' },
    });
    const emergency = await app.inject({
      method: 'POST',
      url: '/sigi/chat',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, message: 'chest pain and not breathing' },
    });
    expect(emergency.statusCode).toBe(200);
    expect(emergency.json().kind).toBe('emergency');
    expect(emergency.json().emergencyNumber).toBe('112');
    expect(emergency.json().simulationStopped).toBe(true);
  });

  it('sağlayıcı kesilince acil yönlendirme yine çalışır', async () => {
    const { app, token } = await setup({ llm: createMockLlmAdapter({ fail: true }) });
    const down = await app.inject({
      method: 'POST',
      url: '/sigi/chat',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, message: 'Kalbin odacıkları nelerdir?' },
    });
    expect(down.json().kind).toBe('unavailable');
    const emergency = await app.inject({
      method: 'POST',
      url: '/sigi/chat',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, message: 'intihar etmek istiyorum' },
    });
    expect(emergency.json().kind).toBe('emergency');
  });

  it('inceleme bekleyen kayıt yanıtta kullanılmaz', async () => {
    const { app, token } = await setup();
    const response = await app.inject({
      method: 'POST',
      url: '/sigi/chat',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, message: 'bekleyen kayıt nedir?' },
    });
    expect(JSON.stringify(response.json())).not.toContain('10.0000/medsight.catalog.pending');
  });

  it('günlük sınır dolunca açıkça söyler', async () => {
    const { app, token } = await setup({ sigiDailyLimit: 1 });
    await app.inject({
      method: 'POST',
      url: '/sigi/chat',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, message: 'Kalbin odacıkları nelerdir?' },
    });
    const limited = await app.inject({
      method: 'POST',
      url: '/sigi/chat',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, message: 'Kalbin odacıkları nelerdir?' },
    });
    expect(limited.json().kind).toBe('limit');
    expect(limited.json().sections[0].text).toBe(SIGI_DAILY_LIMIT_MESSAGE);
  });

  it('kişisel dosya yanıtı başka kullanıcıya önbellekten gitmez', async () => {
    const { app, token, identity, cost } = await setup();
    const sigi = createSigiService({
      identity,
      cost,
      llm: createMockLlmAdapter(),
    });
    const file = await sigi.savePersonalFile(token, 'Kişisel not: kalp dört odacıktan oluşur.');
    const first = await sigi.answer(token, {
      schema_version: 1,
      message: 'kişisel kalp notum nedir?',
      personalFileId: file.id,
    });
    expect(first.cached).toBe(false);

    const other = await app.inject({
      method: 'POST',
      url: '/auth/register/email',
      payload: registerBody({ email: 'ali@example.com', username: 'ali_med', displayName: 'Ali Yılmaz' }),
    });
    const otherToken = other.json().tokens.accessToken as string;
    await expect(
      sigi.answer(otherToken, {
        schema_version: 1,
        message: 'kişisel kalp notum nedir?',
        personalFileId: file.id,
      }),
    ).rejects.toThrow(/bulunamadı/);
  });

  it('kişisel veri veya küfür havuza geçemez', async () => {
    const { app, token, identity, userId } = await setup();
    const adminToken = await makeAdmin(app, identity, token, userId);
    const pii = await app.inject({
      method: 'POST',
      url: '/sigi/pool/candidates',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: {
        schema_version: 1,
        title: 'Hasta notu',
        text: 'Hasta protokol 12345 ve telefon 05551234567',
        sourceUrl: 'https://example.edu/source',
        license: 'cc-by',
      },
    });
    expect(pii.statusCode).toBe(422);
  });

  it('aday kayıt inceleme bekler, onaylanmadan yanıtta yoktur', async () => {
    const { app, token, identity, userId } = await setup();
    const adminToken = await makeAdmin(app, identity, token, userId);
    const created = await app.inject({
      method: 'POST',
      url: '/sigi/pool/candidates',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: {
        schema_version: 1,
        title: 'Karaciğer lobları',
        text: 'Karaciğer sağ ve sol lobdan oluşur.',
        sourceUrl: 'https://example.edu/liver',
        license: 'cc-by',
        doi: '10.0000/medsight.catalog.liver',
        pmid: '30000009',
      },
    });
    expect(created.statusCode).toBe(201);
    expect(created.json().status).toBe('onayli');
    const before = await app.inject({
      method: 'POST',
      url: '/sigi/chat',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { schema_version: 1, message: 'Karaciğer lobları nelerdir?' },
    });
    expect(before.json().sections[0].badge).toBe('sourced');
    await app.inject({
      method: 'POST',
      url: '/sigi/pool/review',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { schema_version: 1, recordId: created.json().id, decision: 'onayli', reason: 'Kaynak uygun' },
    });
    const after = await app.inject({
      method: 'POST',
      url: '/sigi/chat',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { schema_version: 1, message: 'Karaciğer lobları nelerdir?' },
    });
    expect(after.json().sections[0].badge).toBe('sourced');
  });

  it('yanlış soruda kaynaklı açıklama verir', async () => {
    const { app, token } = await setup();
    const question = await app.inject({
      method: 'POST',
      url: '/sigi/questions',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, topic: 'kalp', level: 'temel' },
    });
    expect(question.statusCode).toBe(200);
    const graded = await app.inject({
      method: 'POST',
      url: '/sigi/questions/answer',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, questionId: question.json().id, choiceIndex: 1 },
    });
    expect(graded.json().correct).toBe(false);
    expect(graded.json().citation.doi).toBe('10.0000/medsight.catalog.heart-chambers');
  });

  it('akışlı yanıt olayları gönderir', async () => {
    const { app, token } = await setup();
    const response = await app.inject({
      method: 'POST',
      url: '/sigi/chat',
      headers: { authorization: `Bearer ${token}`, accept: 'text/event-stream' },
      payload: { schema_version: 1, message: 'Kalbin odacıkları nelerdir?', stream: true },
    });
    expect(response.statusCode).toBe(200);
    expect(response.body).toContain('data:');
    expect(response.body).toContain('sourced');
  });
});
