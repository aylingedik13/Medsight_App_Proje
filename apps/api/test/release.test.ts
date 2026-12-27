import { mockReceipt, PRO_PRODUCT_ID } from '@medsight/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.ts';
import { createMemoryStore } from '../src/identity/memory-store.ts';
import { createIdentityService } from '../src/identity/service.ts';
import { createMockSmsAdapter } from '../src/identity/sms.ts';
import { createCostService } from '../src/privacy/cost-service.ts';
import { createNotesMemoryStore } from '../src/notes/memory-store.ts';
import { createNotesService } from '../src/notes/service.ts';

const device = 'device-release-001';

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

describe('Faz 21 yayın kapıları', () => {
  const apps: Array<Awaited<ReturnType<typeof buildApp>>> = [];

  afterEach(async () => {
    await Promise.all(apps.splice(0).map((app) => app.close()));
  });

  async function setup(overrides: Partial<Parameters<typeof buildApp>[0]> = {}) {
    const identity = createIdentityService(createMemoryStore(), createMockSmsAdapter());
    const app = await buildApp({
      ...overrides,
      pingDatabase: async () => true,
      pingRedis: async () => true,
      identity,
    });
    apps.push(app);
    const registered = await app.inject({ method: 'POST', url: '/auth/register/email', payload: registerBody() });
    const token = registered.json().tokens.accessToken as string;
    return { app, token };
  }

  it('eski istemci sürümünü 426 ile durdurur', async () => {
    const { app } = await setup();
    const response = await app.inject({
      method: 'GET',
      url: '/sigi/quota',
      headers: { 'x-medsight-client': '0.0.1' },
    });
    expect(response.statusCode).toBe(426);
  });

  it('güncel istemci ve sağlık kontrolü çalışır', async () => {
    const { app, token } = await setup();
    const health = await app.inject({
      method: 'GET',
      url: '/health',
      headers: { 'x-medsight-client': '0.0.1' },
    });
    expect(health.statusCode).toBe(200);
    const quota = await app.inject({
      method: 'GET',
      url: '/sigi/quota',
      headers: { authorization: `Bearer ${token}`, 'x-medsight-client': '1.0.0' },
    });
    expect(quota.statusCode).toBe(200);
  });

  it('yasal metinler hukukçu onayı bekler ve rıza kaydı tutulur', async () => {
    const { app, token } = await setup();
    const before = await app.inject({
      method: 'GET',
      url: '/legal',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(before.statusCode).toBe(200);
    expect(before.json().lawyerApproved).toBe(false);
    expect(before.json().accepted).toBe(false);
    const saved = await app.inject({
      method: 'POST',
      url: '/legal/consent',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: 1,
        privacyAccepted: true,
        consentAccepted: true,
        termsAccepted: true,
      },
    });
    expect(saved.statusCode).toBe(200);
    expect(saved.json().accepted).toBe(true);
  });

  it('makale listesi onaylı havuz kayıtlarını döner', async () => {
    const { app, token } = await setup();
    const response = await app.inject({
      method: 'GET',
      url: '/sigi/articles?filter=en',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(response.statusCode).toBe(200);
    const items = response.json().items as Array<{ language: string; inPool: boolean }>;
    expect(items.length).toBeGreaterThan(0);
    expect(items.every((item) => item.language === 'en' && item.inPool)).toBe(true);
  });

  it('abonelik iptali dönem sonuna kadar Pro tutar, iade hemen kapatır', async () => {
    const { app, token } = await setup();
    const bought = await app.inject({
      method: 'POST',
      url: '/billing/purchase',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: 1,
        store: 'mock',
        productId: PRO_PRODUCT_ID,
        receipt: mockReceipt('mock', PRO_PRODUCT_ID, 'release01'),
      },
    });
    expect(bought.statusCode).toBe(200);
    const canceled = await app.inject({
      method: 'POST',
      url: '/billing/cancel',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, confirm: true },
    });
    expect(canceled.json().plan).toBe('pro');
    const refunded = await app.inject({
      method: 'POST',
      url: '/billing/refund',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, confirm: true },
    });
    expect(refunded.json().plan).toBe('free');
  });

  it('bot ve döngü harcamasında tavan kill switch açar, ücretsiz notlar durur', async () => {
    const identity = createIdentityService(createMemoryStore(), createMockSmsAdapter());
    const cost = createCostService({
      appEnv: 'development',
      paidFeaturesEnabled: true,
      capUsd: 0.3,
    });
    const notes = createNotesService(createNotesMemoryStore(), identity);
    const app = await buildApp({
      pingDatabase: async () => true,
      pingRedis: async () => true,
      identity,
      cost,
      notes,
      paidFeaturesEnabled: true,
      capUsd: 0.3,
    });
    apps.push(app);
    const registered = await app.inject({ method: 'POST', url: '/auth/register/email', payload: registerBody() });
    const token = registered.json().tokens.accessToken as string;

    const bot = await Promise.all(
      Array.from({ length: 8 }, (_, index) =>
        cost.runPaidCall({
          userId: `bot-${index}`,
          actorPseudonym: `b${index}`,
          kind: 'model',
          amountUsd: 0.1,
          execute: async () => true,
        }).then(
          () => 'ok',
          () => 'blocked',
        ),
      ),
    );
    expect(bot).toContain('blocked');
    expect(cost.paidFeaturesOpen()).toBe(false);

    await expect(
      cost.runPaidCall({
        userId: 'loop-user',
        actorPseudonym: 'loop',
        kind: 'web_search',
        amountUsd: 0.1,
        execute: async () => true,
      }),
    ).rejects.toThrow(/Ücretli özellik kotası doldu/);

    const listed = await app.inject({
      method: 'GET',
      url: '/notes',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(listed.statusCode).toBe(200);
  });

  it('tarayıcı ön kontrolünde x-medsight-client başlığına izin verir', async () => {
    const { app } = await setup();
    const preflight = await app.inject({
      method: 'OPTIONS',
      url: '/opportunities',
      headers: {
        origin: 'http://localhost:8081',
        'access-control-request-method': 'GET',
        'access-control-request-headers': 'authorization,content-type,x-medsight-client,x-device-id',
      },
    });
    expect(preflight.statusCode).toBe(204);
    expect(preflight.headers['access-control-allow-origin']).toBe('http://localhost:8081');
    expect(String(preflight.headers['access-control-allow-headers']).toLowerCase()).toContain('x-medsight-client');
    expect(String(preflight.headers['access-control-allow-headers']).toLowerCase()).toContain('x-device-id');

    const news = await app.inject({
      method: 'OPTIONS',
      url: '/news',
      headers: {
        origin: 'http://localhost:8081',
        'access-control-request-method': 'GET',
        'access-control-request-headers': 'x-medsight-client',
      },
    });
    expect(news.statusCode).toBe(204);
    expect(String(news.headers['access-control-allow-headers']).toLowerCase()).toContain('x-medsight-client');
  });

  it('tarayıcı ön kontrolünde PUT yöntemine izin verir', async () => {
    const { app } = await setup();
    const preflight = await app.inject({
      method: 'OPTIONS',
      url: '/radar/prefs',
      headers: {
        origin: 'http://localhost:8081',
        'access-control-request-method': 'PUT',
        'access-control-request-headers': 'authorization,content-type,x-medsight-client,x-device-id',
      },
    });
    expect(preflight.statusCode).toBe(204);
    expect(preflight.headers['access-control-allow-origin']).toBe('http://localhost:8081');
    expect(String(preflight.headers['access-control-allow-methods']).toUpperCase()).toContain('PUT');
    const allowHeaders = String(preflight.headers['access-control-allow-headers']).toLowerCase();
    expect(allowHeaders).toContain('authorization');
    expect(allowHeaders).toContain('content-type');
    expect(allowHeaders).toContain('x-medsight-client');
    expect(allowHeaders).toContain('x-device-id');
  });

  it('izin verilmeyen kaynaktan gelen ön kontrolde CORS başlığı yazılmaz', async () => {
    const { app } = await setup();
    const preflight = await app.inject({
      method: 'OPTIONS',
      url: '/radar/prefs',
      headers: {
        origin: 'http://evil.example',
        'access-control-request-method': 'PUT',
        'access-control-request-headers': 'content-type,x-medsight-client',
      },
    });
    expect(preflight.statusCode).toBe(204);
    expect(preflight.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('PUT tercih kaydı izinli kaynaktan CORS ile döner', async () => {
    const { app, token } = await setup();
    const saved = await app.inject({
      method: 'PUT',
      url: '/radar/prefs',
      headers: {
        origin: 'http://localhost:8081',
        authorization: `Bearer ${token}`,
        'x-medsight-client': '1.0.0',
      },
      payload: {
        schema_version: 1,
        newsEnabled: false,
        opportunityEnabled: false,
        notifyPermission: 'unknown',
        calendarPermission: 'unknown',
      },
    });
    expect(saved.statusCode).toBe(200);
    expect(saved.headers['access-control-allow-origin']).toBe('http://localhost:8081');
    expect(saved.json().newsEnabled).toBe(false);
    expect(saved.json().opportunityEnabled).toBe(false);

    const loaded = await app.inject({
      method: 'GET',
      url: '/radar/prefs',
      headers: {
        origin: 'http://localhost:8081',
        authorization: `Bearer ${token}`,
        'x-medsight-client': '1.0.0',
      },
    });
    expect(loaded.statusCode).toBe(200);
    expect(loaded.json().newsEnabled).toBe(false);
    expect(loaded.json().opportunityEnabled).toBe(false);
  });
});
