import { afterEach, describe, expect, it } from 'vitest';
import { OPPORTUNITY_SCAN_SCHEMA_VERSION } from '@medsight/shared';
import { buildApp } from '../src/app.ts';
import { totpCode } from '../src/identity/crypto.ts';
import { createMemoryStore } from '../src/identity/memory-store.ts';
import { createIdentityService } from '../src/identity/service.ts';
import { createMockSmsAdapter } from '../src/identity/sms.ts';
import { createMemoryAuditLog } from '../src/privacy/audit.ts';
import { createCostService } from '../src/privacy/cost-service.ts';
import { createOpportunityScanService } from '../src/opportunity-scan/service.ts';
import { createMockOpportunitySearchAdapter } from '../src/opportunity-scan/search.ts';
import { createRadarService } from '../src/radar/service.ts';

const device = 'device-scan-001';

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

describe('Faz 21 Ek 2 tarama hattı', () => {
  const apps: Array<Awaited<ReturnType<typeof buildApp>>> = [];

  afterEach(async () => {
    await Promise.all(apps.splice(0).map((app) => app.close()));
  });

  async function setup(options?: { dailyCapUsd?: number; capUsd?: number }) {
    const identity = createIdentityService(createMemoryStore(), createMockSmsAdapter());
    const cost = createCostService({
      appEnv: 'development',
      paidFeaturesEnabled: false,
      capUsd: options?.capUsd ?? 5,
    });
    const audit = createMemoryAuditLog();
    const radar = createRadarService({
      identity,
      now: () => Date.parse('2026-12-27T12:00:00.000Z'),
    });
    await radar.ready;
    const scan = createOpportunityScanService({
      identity,
      cost,
      audit,
      now: () => Date.parse('2026-12-27T12:00:00.000Z'),
      capUsd: options?.capUsd ?? 5,
      onApproved: (item) => {
        radar.notifyScanOpportunity({
          id: item.id,
          title: item.title,
          branch: item.branch,
          department: item.department,
          deadlineAt: item.deadlineAt,
        });
      },
      ...(options?.dailyCapUsd !== undefined ? { dailyCapUsd: options.dailyCapUsd } : {}),
    });
    const app = await buildApp({
      pingDatabase: async () => true,
      pingRedis: async () => true,
      identity,
      cost,
      audit,
      radar,
      opportunityScan: scan,
    });
    apps.push(app);
    const registered = await app.inject({ method: 'POST', url: '/auth/register/email', payload: registerBody() });
    const token = registered.json().tokens.accessToken as string;
    const userId = registered.json().profile.id as string;
    return { app, token, userId, identity, scan, cost };
  }

  async function makeAdmin(
    app: Awaited<ReturnType<typeof buildApp>>,
    identity: ReturnType<typeof createIdentityService>,
    token: string,
    userId: string,
  ) {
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

  it('sahte arama sağlayıcısı dışarıya istek atmaz', async () => {
    const original = globalThis.fetch;
    let called = false;
    globalThis.fetch = (async () => {
      called = true;
      throw new Error('network blocked');
    }) as typeof fetch;
    try {
      const official = createMockOpportunitySearchAdapter('mock-official');
      const shadow = createMockOpportunitySearchAdapter('mock-shadow');
      const officialHits = await official.search('nursing student burs');
      const shadowHits = await shadow.search('nursing student burs');
      expect(officialHits.length).toBeGreaterThan(0);
      expect(shadowHits.length).toBeGreaterThan(0);

      const { scan } = await setup();
      const ran = await scan.runScan({ force: true });
      expect(ran.ran).toBe(true);
      expect(called).toBe(false);
    } finally {
      globalThis.fetch = original;
    }
  });

  it('tarama aday havuzuna düşer, onaylanmadan kullanıcı API dönmez', async () => {
    const { app, token, identity, userId, scan } = await setup();
    const ran = await scan.runScan({ force: true });
    expect(ran.ran).toBe(true);

    const published = await app.inject({
      method: 'GET',
      url: '/opportunity-scan/published',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(published.statusCode).toBe(200);
    expect(published.json().items).toEqual([]);

    const opportunities = await app.inject({
      method: 'GET',
      url: '/opportunities',
      headers: { authorization: `Bearer ${token}` },
    });
    const news = await app.inject({
      method: 'GET',
      url: '/news?filter=all',
      headers: { authorization: `Bearer ${token}` },
    });
    const scanTitles = ['Dijital sağlık hackathon', 'Hızlı kabul kongresi', 'Ücretli staj ilanı'];
    for (const title of scanTitles) {
      expect(opportunities.json().items.some((item: { title: string }) => item.title === title)).toBe(false);
      expect(news.json().items.some((item: { title: string }) => item.title === title)).toBe(false);
    }

    const adminToken = await makeAdmin(app, identity, token, userId);
    const queue = await app.inject({
      method: 'GET',
      url: '/admin/opportunity-scan/candidates',
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(queue.statusCode).toBe(200);
    expect(queue.json().items.length).toBeGreaterThan(0);
    const pending = queue.json().items.find((item: { title: string; status: string }) => item.title === 'Dijital sağlık hackathon');
    expect(pending).toBeTruthy();
    expect(pending.status).not.toBe('approved');

    const approved = await app.inject({
      method: 'POST',
      url: `/admin/opportunity-scan/candidates/${pending.id}/review`,
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { schema_version: OPPORTUNITY_SCAN_SCHEMA_VERSION, decision: 'approve' },
    });
    expect(approved.statusCode).toBe(200);
    const after = await app.inject({
      method: 'GET',
      url: '/opportunity-scan/published',
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(after.json().items.some((item: { title: string }) => item.title === 'Dijital sağlık hackathon')).toBe(true);
    expect(after.json().items.every((item: { summary: string }) => !item.summary.includes('tam metin'))).toBe(true);

    const inbox = await app.inject({
      method: 'GET',
      url: '/radar/notifications',
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(inbox.statusCode).toBe(200);
    expect(inbox.json().items.some((item: { title: string; channel: string }) => item.title === 'Dijital sağlık hackathon' && item.channel === 'opportunity')).toBe(
      true,
    );

    const rejectedPending = queue.json().items.find((item: { title: string }) => item.title === 'Hızlı kabul kongresi');
    expect(rejectedPending).toBeTruthy();
    if (!rejectedPending) return;
    const rejected = await app.inject({
      method: 'POST',
      url: `/admin/opportunity-scan/candidates/${rejectedPending.id}/review`,
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { schema_version: OPPORTUNITY_SCAN_SCHEMA_VERSION, decision: 'reject' },
    });
    expect(rejected.statusCode).toBe(200);
    const afterReject = await app.inject({
      method: 'GET',
      url: '/opportunity-scan/published',
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(afterReject.statusCode).toBe(200);
    expect(afterReject.json().items.some((item: { title: string }) => item.title === 'Hızlı kabul kongresi')).toBe(false);
    expect(afterReject.json().items.some((item: { title: string }) => item.title === 'Dijital sağlık hackathon')).toBe(true);
  });

  it('yönetici API 2FA olmadan açılmaz', async () => {
    const { app, token, identity, userId } = await setup();
    const denied = await app.inject({
      method: 'GET',
      url: '/admin/opportunity-scan/candidates',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(denied.statusCode).toBe(403);

    const user = identity.store.getUserById(userId);
    expect(user).toBeTruthy();
    if (!user) return;
    identity.store.updateUser({ ...user, role: 'admin', totpEnabled: false });
    const adminWithout2fa = await app.inject({
      method: 'GET',
      url: '/admin/opportunity-scan/candidates',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(adminWithout2fa.statusCode).toBe(403);
    const runWithout2fa = await app.inject({
      method: 'POST',
      url: '/admin/opportunity-scan/run',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(runWithout2fa.statusCode).toBe(403);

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
    const adminToken = login.json().tokens.accessToken as string;
    const allowed = await app.inject({
      method: 'GET',
      url: '/admin/opportunity-scan/candidates',
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(allowed.statusCode).toBe(200);
  });

  it('maliyet tavanı aşılınca tarama durur ve nedeni kaydeder', async () => {
    const { app, token, identity, userId, scan } = await setup({ dailyCapUsd: 0.0005 });
    const ran = await scan.runScan({ force: true });
    expect(ran.ran).toBe(false);
    expect(ran.reason).toBe('daily_cap');
    const adminToken = await makeAdmin(app, identity, token, userId);
    const status = await app.inject({
      method: 'GET',
      url: '/admin/opportunity-scan/status',
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(status.json().lastStop.reason).toBe('daily_cap');
  });

  it('aynı içerik değişmediyse ikinci taramada yeniden ücret yazılmaz', async () => {
    const { scan, cost } = await setup();
    await scan.runScan({ force: true });
    const spentAfterFirst = cost.spentUsd();
    await scan.runScan({ force: true });
    expect(cost.spentUsd()).toBe(spentAfterFirst);
  });
});
