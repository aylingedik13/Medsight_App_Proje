import { billingConfigFromValues, mockReceipt, PRO_PRODUCT_ID } from '@medsight/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.ts';
import { createMemoryStore } from '../src/identity/memory-store.ts';
import { createIdentityService } from '../src/identity/service.ts';
import { createMockSmsAdapter } from '../src/identity/sms.ts';
import { totpCode } from '../src/identity/crypto.ts';
import { createMemoryAuditLog } from '../src/privacy/audit.ts';
import { createCostService } from '../src/privacy/cost-service.ts';

const device = 'device-billing-001';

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

describe('Faz 20 Pro ve kota', () => {
  const apps: Array<Awaited<ReturnType<typeof buildApp>>> = [];

  afterEach(async () => {
    await Promise.all(apps.splice(0).map((app) => app.close()));
  });

  async function setup(options?: { now?: () => number; freeDaily?: number }) {
    const identity = createIdentityService(createMemoryStore(), createMockSmsAdapter());
    const billingConfig = billingConfigFromValues({
      freeDaily: options?.freeDaily,
      proDaily: 8,
      proMonthlyPriceUsd: 5.5,
    });
    const cost = createCostService({
      appEnv: 'development',
      paidFeaturesEnabled: false,
      capUsd: 5,
      quota: billingConfig.quota,
      ...(options?.now ? { now: options.now } : {}),
    });
    const audit = createMemoryAuditLog();
    const app = await buildApp({
      pingDatabase: async () => true,
      pingRedis: async () => true,
      identity,
      audit,
      cost,
      billingConfig,
      ...(options?.now ? { now: options.now } : {}),
    });
    apps.push(app);
    const registered = await app.inject({ method: 'POST', url: '/auth/register/email', payload: registerBody() });
    return {
      app,
      identity,
      cost,
      token: registered.json().tokens.accessToken as string,
      userId: registered.json().profile.id as string,
    };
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

  it('sahte istemci Pro iddiasını reddeder', async () => {
    const { app, token, cost, userId } = await setup();
    const claimed = await app.inject({
      method: 'POST',
      url: '/billing/claim',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, isPro: true, plan: 'pro' },
    });
    expect(claimed.statusCode).toBe(403);
    const fakePurchase = await app.inject({
      method: 'POST',
      url: '/billing/purchase',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, isPro: true },
    });
    expect(fakePurchase.statusCode).toBe(403);
    const status = await app.inject({
      method: 'GET',
      url: '/billing/status',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(status.json().plan).toBe('free');
    expect(cost.isPro(userId)).toBe(false);
  });

  it('geçerli mock belgeyle Pro açılır ve geri yüklenir', async () => {
    const { app, token, cost, userId } = await setup();
    const receipt = mockReceipt('apple', PRO_PRODUCT_ID, 'restore01');
    const purchased = await app.inject({
      method: 'POST',
      url: '/billing/purchase',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, store: 'apple', productId: PRO_PRODUCT_ID, receipt },
    });
    expect(purchased.statusCode).toBe(200);
    expect(purchased.json().plan).toBe('pro');
    expect(cost.isPro(userId)).toBe(true);
    const restored = await app.inject({
      method: 'POST',
      url: '/billing/restore',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, store: 'apple', receipts: [receipt] },
    });
    expect(restored.statusCode).toBe(200);
    expect(restored.json().plan).toBe('pro');
  });

  it('abonelik bitince Pro kapanır, hesap ve veri durur', async () => {
    let clock = 1_700_000_000_000;
    const { app, token, cost, userId } = await setup({ now: () => clock });
    const receipt = mockReceipt('google', PRO_PRODUCT_ID, 'expire01');
    await app.inject({
      method: 'POST',
      url: '/billing/purchase',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, store: 'google', productId: PRO_PRODUCT_ID, receipt },
    });
    expect(cost.isPro(userId)).toBe(true);
    clock += 31 * 24 * 60 * 60 * 1000;
    const status = await app.inject({
      method: 'GET',
      url: '/billing/status',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(status.json().plan).toBe('free');
    expect(status.json().status).toBe('expired');
    expect(cost.isPro(userId)).toBe(false);
    const me = await app.inject({
      method: 'GET',
      url: '/me',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(me.statusCode).toBe(200);
    expect(me.json().username).toBe('ayse_med');
  });

  it('kota değerleri yapılandırmadan gelir, yeni sürüm gerekmez', async () => {
    const first = await setup({ freeDaily: 3 });
    const firstStatus = await first.app.inject({
      method: 'GET',
      url: '/billing/status',
      headers: { authorization: `Bearer ${first.token}` },
    });
    expect(firstStatus.json().dailyLimit).toBe(3);
    expect(firstStatus.json().priceUsd).toBe(5.5);
    const second = await setup({ freeDaily: 11 });
    const secondStatus = await second.app.inject({
      method: 'GET',
      url: '/billing/status',
      headers: { authorization: `Bearer ${second.token}` },
    });
    expect(secondStatus.json().dailyLimit).toBe(11);
  });

  it('iptal dönem sonuna kadar Pro bırakır, iade hemen kapatır', async () => {
    const { app, token, cost, userId } = await setup();
    await app.inject({
      method: 'POST',
      url: '/billing/purchase',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: 1,
        store: 'mock',
        productId: PRO_PRODUCT_ID,
        receipt: mockReceipt('mock', PRO_PRODUCT_ID, 'cancel01'),
      },
    });
    const canceled = await app.inject({
      method: 'POST',
      url: '/billing/cancel',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, confirm: true },
    });
    expect(canceled.json().status).toBe('canceled');
    expect(canceled.json().plan).toBe('pro');
    expect(cost.isPro(userId)).toBe(true);
    const refunded = await app.inject({
      method: 'POST',
      url: '/billing/refund',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, confirm: true },
    });
    expect(refunded.json().status).toBe('refunded');
    expect(refunded.json().plan).toBe('free');
    expect(cost.isPro(userId)).toBe(false);
  });

  it('geçersiz belge Pro açmaz', async () => {
    const { app, token, cost, userId } = await setup();
    const denied = await app.inject({
      method: 'POST',
      url: '/billing/purchase',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: 1,
        store: 'apple',
        productId: PRO_PRODUCT_ID,
        receipt: 'client-says-i-am-pro',
      },
    });
    expect(denied.statusCode).toBe(400);
    expect(cost.isPro(userId)).toBe(false);
  });

  it('yönetici maliyet panosu aktif kullanıcı başı maliyeti gösterir', async () => {
    const { app, identity, token, userId } = await setup();
    const adminToken = await makeAdmin(app, identity, token, userId);
    const dashboard = await app.inject({
      method: 'GET',
      url: '/admin/cost',
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(dashboard.statusCode).toBe(200);
    expect(dashboard.json().activeUsers).toBeGreaterThan(0);
    expect(dashboard.json().monthlyCostPerActiveUserUsd).toBeGreaterThanOrEqual(0);
    expect(dashboard.json().storeCommissionRate).toBe(0.15);
    expect(dashboard.json().marginRate).toBe(0.2);
  });
});
