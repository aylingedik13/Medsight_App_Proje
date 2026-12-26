import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.ts';
import { totpCode } from '../src/identity/crypto.ts';
import { createMemoryStore } from '../src/identity/memory-store.ts';
import { createIdentityService } from '../src/identity/service.ts';
import { createMockSmsAdapter } from '../src/identity/sms.ts';

const device = 'device-owner-1';
const ownerEmail = 'owner@example.com';

function registerBody(overrides: Record<string, unknown> = {}) {
  return {
    email: ownerEmail,
    password: 'GucluParola1',
    username: 'owner_med',
    displayName: 'Owner User',
    declaredRole: 'student',
    branch: 'nursing',
    adultConfirmed: true,
    deviceId: device,
    ...overrides,
  };
}

describe('ilk yönetici', () => {
  const apps: Array<Awaited<ReturnType<typeof buildApp>>> = [];

  afterEach(async () => {
    await Promise.all(apps.splice(0).map((app) => app.close()));
  });

  async function setup(adminEmail?: string) {
    const identity = createIdentityService(createMemoryStore(), createMockSmsAdapter(), Date.now, {
      ...(adminEmail ? { adminEmail } : {}),
    });
    const app = await buildApp({
      pingDatabase: async () => true,
      pingRedis: async () => true,
      identity,
    });
    apps.push(app);
    return { app, identity };
  }

  it('ADMIN_EMAIL yoksa kayıt yönetici yapmaz', async () => {
    const { app } = await setup();
    const registered = await app.inject({ method: 'POST', url: '/auth/register/email', payload: registerBody() });
    expect(registered.json().profile.role).toBe('user');
  });

  it('sahip hesabı 2FA kurulmadan yönetici olmaz', async () => {
    const { app } = await setup(ownerEmail);
    const registered = await app.inject({ method: 'POST', url: '/auth/register/email', payload: registerBody() });
    expect(registered.statusCode).toBe(201);
    expect(registered.json().profile.role).toBe('user');
    const token = registered.json().tokens.accessToken as string;
    const denied = await app.inject({
      method: 'GET',
      url: '/admin/cost',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(denied.statusCode).toBe(403);
  });

  it('sahip 2FA kurunca yönetici olur ve TOTP ister', async () => {
    const { app } = await setup(ownerEmail);
    const registered = await app.inject({ method: 'POST', url: '/auth/register/email', payload: registerBody() });
    const token = registered.json().tokens.accessToken as string;
    const setupTotp = await app.inject({
      method: 'POST',
      url: '/auth/2fa/setup',
      headers: { authorization: `Bearer ${token}` },
    });
    const secret = setupTotp.json().secret as string;
    const enabled = await app.inject({
      method: 'POST',
      url: '/auth/2fa/enable',
      headers: { authorization: `Bearer ${token}` },
      payload: { code: totpCode(secret) },
    });
    expect(enabled.statusCode).toBe(200);
    expect(enabled.json().profile.role).toBe('admin');

    const without = await app.inject({
      method: 'POST',
      url: '/auth/login/email',
      payload: { email: ownerEmail, password: 'GucluParola1', deviceId: device },
    });
    expect(without.statusCode).toBe(401);

    const withTotp = await app.inject({
      method: 'POST',
      url: '/auth/login/email',
      payload: { email: ownerEmail, password: 'GucluParola1', deviceId: device, totp: totpCode(secret) },
    });
    expect(withTotp.statusCode).toBe(200);
    expect(withTotp.json().profile.role).toBe('admin');
  });

  it('açılışta 2FA’lı sahip hesabını yönetici yapar', async () => {
    const { identity } = await setup(ownerEmail);
    const registered = await identity.registerEmail(registerBody());
    const setupTotp = identity.setupTotp(registered.tokens.accessToken);
    await identity.enableTotp(registered.tokens.accessToken, totpCode(setupTotp.secret));
    const user = identity.store.getUserByEmail(ownerEmail);
    expect(user).toBeTruthy();
    if (!user) return;
    identity.store.updateUser({ ...user, role: 'user' });
    identity.syncOwnerAdmin();
    expect(identity.store.getUserByEmail(ownerEmail)?.role).toBe('admin');
  });
});
