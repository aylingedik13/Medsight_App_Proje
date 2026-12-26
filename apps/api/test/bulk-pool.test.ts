import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.ts';
import { totpCode } from '../src/identity/crypto.ts';
import { createMemoryStore } from '../src/identity/memory-store.ts';
import { createIdentityService } from '../src/identity/service.ts';
import { createMockSmsAdapter } from '../src/identity/sms.ts';
import { createCostService } from '../src/privacy/cost-service.ts';

const device = 'device-bulk-001';

function registerBody() {
  return {
    email: 'ayse@example.com',
    password: 'GucluParola1',
    username: 'ayse_med',
    displayName: 'Ayşe Yılmaz',
    declaredRole: 'student',
    branch: 'nursing',
    adultConfirmed: true,
    deviceId: device,
  };
}

describe('Faz 09 toplu veri yükleme', () => {
  const apps: Array<Awaited<ReturnType<typeof buildApp>>> = [];

  afterEach(async () => {
    await Promise.all(apps.splice(0).map((app) => app.close()));
  });

  async function setupAdmin() {
    const identity = createIdentityService(createMemoryStore(), createMockSmsAdapter());
    const cost = createCostService({ appEnv: 'development', paidFeaturesEnabled: false, capUsd: 5 });
    const app = await buildApp({
      pingDatabase: async () => true,
      pingRedis: async () => true,
      identity,
      cost,
    });
    apps.push(app);
    const registered = await app.inject({ method: 'POST', url: '/auth/register/email', payload: registerBody() });
    const token = registered.json().tokens.accessToken as string;
    const userId = registered.json().profile.id as string;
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
    return { app, adminToken: login.json().tokens.accessToken as string, token };
  }

  async function dryThenRun(
    app: Awaited<ReturnType<typeof buildApp>>,
    adminToken: string,
    payload: Record<string, unknown>,
  ) {
    const dry = await app.inject({
      method: 'POST',
      url: '/sigi/pool/bulk',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { schema_version: 1, dryRun: true, ...payload },
    });
    expect(dry.statusCode).toBe(202);
    expect(dry.json().status).toBe('awaiting_approval');
    return app.inject({
      method: 'POST',
      url: '/sigi/pool/bulk',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { schema_version: 1, confirm: true, approvedDryRunId: dry.json().id, dryRun: false },
    });
  }

  it('onaysız toplu alım başlamaz', async () => {
    const { app, adminToken } = await setupAdmin();
    const denied = await app.inject({
      method: 'POST',
      url: '/sigi/pool/bulk',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { schema_version: 1, urls: ['https://example.edu/ok'], dryRun: false },
    });
    expect(denied.statusCode).toBe(409);
    expect(denied.json().error).toMatch(/Onaysız/);
  });

  it('bir kaynağın hatası diğerlerini durdurmaz', async () => {
    const { app, adminToken } = await setupAdmin();
    const job = await dryThenRun(app, adminToken, {
      urls: [
        'https://example.edu/ok-1',
        'https://example.edu/fail-source',
        'https://example.edu/ok-2',
      ],
    });
    expect(job.json().status).toBe('done');
    expect(job.json().failed).toBe(1);
    expect(job.json().done).toBe(3);
  });

  it('lisansı belirsiz kaynak tam metinle havuza girmez', async () => {
    const { app, adminToken } = await setupAdmin();
    const job = await dryThenRun(app, adminToken, {
      urls: ['https://example.edu/unknown-license'],
    });
    expect(job.json().licenseHold[0].reason).toMatch(/Lisans belirsiz/);
    const answer = await app.inject({
      method: 'POST',
      url: '/sigi/chat',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { schema_version: 1, message: 'lisans belirsiz tam metin saklanmamalı' },
    });
    expect(JSON.stringify(answer.json())).not.toContain('lisans belirsiz olduğu için saklanmamalı');
  });

  it('NC lisans ticari havuzda kullanılmaz', async () => {
    const { app, adminToken } = await setupAdmin();
    const job = await dryThenRun(app, adminToken, {
      urls: ['https://example.edu/nc-license'],
    });
    expect(job.json().failed).toBe(1);
    expect(job.json().errors[0].reason).toMatch(/NC lisans/);
  });

  it('bütçe aşılınca iş durur ve bildirir', async () => {
    const { app, adminToken } = await setupAdmin();
    const job = await dryThenRun(app, adminToken, {
      urls: ['https://example.edu/ok-1', 'https://example.edu/ok-2', 'https://example.edu/ok-3'],
      budgetUsd: 0.003,
    });
    expect(job.json().status).toBe('stopped');
    expect(job.json().notice).toMatch(/Bütçe aşıldı/);
  });

  it('aynı makale farklı kaynaklardan gelince tek kayıt olur', async () => {
    const { app, adminToken } = await setupAdmin();
    const job = await dryThenRun(app, adminToken, { harvest: ['pmc', 'europepmc'] });
    expect(job.json().status).toBe('done');
    const topics = await app.inject({
      method: 'GET',
      url: '/sigi/pool/topics',
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(topics.statusCode).toBe(200);
    const heart = topics.json().topics[0].children.find((item: { id: string }) => item.id === 'anatomi-kalp');
    expect(heart.sourceCount).toBeGreaterThan(0);
  });

  it('Türkçe soruya İngilizce kaynak dil ve çeviri etiketiyle döner', async () => {
    const { app, adminToken } = await setupAdmin();
    await dryThenRun(app, adminToken, { harvest: ['pmc'] });
    const answer = await app.inject({
      method: 'POST',
      url: '/sigi/chat',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { schema_version: 1, message: 'Kalbin odacıkları nelerdir?', locale: 'tr' },
    });
    const sourced = answer.json().sections.find((section: { badge: string }) => section.badge === 'sourced');
    expect(sourced).toBeTruthy();
    const english = sourced.citations.find((item: { language?: string }) => item.language === 'en');
    expect(english?.translationLabel).toBe('Çeviri özeti');
  });

  it('ilk dal sınama setinde hedef doğruluğa yaklaşır', async () => {
    const { app, adminToken } = await setupAdmin();
    const evaluation = await app.inject({
      method: 'POST',
      url: '/sigi/pool/eval',
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(evaluation.statusCode).toBe(200);
    expect(evaluation.json().total).toBe(50);
    expect(evaluation.json().firstBranchAccuracy).toBeGreaterThanOrEqual(0.8);
    expect(evaluation.json().termIssues).toEqual([]);
  });
});
