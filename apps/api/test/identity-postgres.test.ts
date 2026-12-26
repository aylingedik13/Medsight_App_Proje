import { randomUUID } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import { createDatabasePool } from '../src/db.ts';
import { totpCode } from '../src/identity/crypto.ts';
import { createPostgresStore } from '../src/identity/postgres-store.ts';
import { createIdentityService } from '../src/identity/service.ts';
import { createMockSmsAdapter } from '../src/identity/sms.ts';
import { buildApp } from '../src/app.ts';

const databaseUrl = process.env.DATABASE_URL ?? 'postgresql://medsight:medsight@localhost:5432/medsight';
const device = 'device-pg-111';

function registerBody(suffix: string, email: string) {
  return {
    email,
    password: 'GucluParola1',
    username: `user_${suffix}`,
    displayName: 'Postgres User',
    declaredRole: 'student',
    branch: 'nursing',
    adultConfirmed: true,
    deviceId: device,
  };
}

describe('postgres kimlik deposu', () => {
  const pools: Array<ReturnType<typeof createDatabasePool>> = [];
  const apps: Array<Awaited<ReturnType<typeof buildApp>>> = [];

  afterEach(async () => {
    await Promise.all(apps.splice(0).map((app) => app.close()));
    await Promise.all(pools.splice(0).map((pool) => pool.end()));
  });

  it('kayıt Postgres’te kalır ve yeni depo aynı hesabı okur', async () => {
    const pool = createDatabasePool(databaseUrl);
    pools.push(pool);
    const store = await createPostgresStore(pool);
    const identity = createIdentityService(store, createMockSmsAdapter());
    const suffix = randomUUID().slice(0, 8);
    const email = `keep_${suffix}@example.com`;
    const registered = await identity.registerEmail(registerBody(suffix, email));
    await store.flush();

    const reloaded = await createPostgresStore(pool);
    const found = reloaded.getUserByEmail(email);
    expect(found?.id).toBe(registered.profile.id);
    expect(found?.username).toBe(`user_${suffix}`);
  });

  it('ADMIN_EMAIL hesabı 2FA olmadan yönetici yetkisi almaz, 2FA sonrası alır', async () => {
    const pool = createDatabasePool(databaseUrl);
    pools.push(pool);
    const store = await createPostgresStore(pool);
    const suffix = randomUUID().slice(0, 8);
    const email = `owner_${suffix}@example.com`;
    const identity = createIdentityService(store, createMockSmsAdapter(), Date.now, { adminEmail: email });
    const app = await buildApp({
      pingDatabase: async () => true,
      pingRedis: async () => true,
      identity,
    });
    apps.push(app);

    const registered = await app.inject({
      method: 'POST',
      url: '/auth/register/email',
      payload: registerBody(suffix, email),
    });
    expect(registered.statusCode).toBe(201);
    expect(registered.json().profile.role).toBe('user');
    const token = registered.json().tokens.accessToken as string;
    const denied = await app.inject({
      method: 'GET',
      url: '/admin/cost',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(denied.statusCode).toBe(403);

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
    await store.flush();

    const login = await app.inject({
      method: 'POST',
      url: '/auth/login/email',
      payload: { email, password: 'GucluParola1', deviceId: device, totp: totpCode(secret) },
    });
    expect(login.statusCode).toBe(200);
    expect(login.json().profile.role).toBe('admin');
    const adminToken = login.json().tokens.accessToken as string;
    const allowed = await app.inject({
      method: 'GET',
      url: '/admin/cost',
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(allowed.statusCode).toBe(200);
  });

  it('başka e-posta ADMIN_EMAIL olsa bile yönetici olmaz', async () => {
    const pool = createDatabasePool(databaseUrl);
    pools.push(pool);
    const store = await createPostgresStore(pool);
    const suffix = randomUUID().slice(0, 8);
    const identity = createIdentityService(store, createMockSmsAdapter(), Date.now, {
      adminEmail: `owner_${suffix}@example.com`,
    });
    const registered = await identity.registerEmail(registerBody(suffix, `other_${suffix}@example.com`));
    const setup = identity.setupTotp(registered.tokens.accessToken);
    const enabled = await identity.enableTotp(registered.tokens.accessToken, totpCode(setup.secret));
    expect(enabled.profile.role).toBe('user');
  });
});
