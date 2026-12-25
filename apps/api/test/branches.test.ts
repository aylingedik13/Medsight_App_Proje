import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.ts';
import { totpCode } from '../src/identity/crypto.ts';
import { createMemoryStore } from '../src/identity/memory-store.ts';
import { createIdentityService } from '../src/identity/service.ts';
import { createMockSmsAdapter } from '../src/identity/sms.ts';
import { createBranchService } from '../src/branches/service.ts';

const device = 'device-branch-1';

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

describe('branş katalogu', () => {
  const apps: Array<Awaited<ReturnType<typeof buildApp>>> = [];

  afterEach(async () => {
    await Promise.all(apps.splice(0).map((app) => app.close()));
  });

  async function setup() {
    const store = createMemoryStore();
    const identity = createIdentityService(store, createMockSmsAdapter());
    const branches = createBranchService(identity);
    const hooked = createIdentityService(store, createMockSmsAdapter(), Date.now, {
      isActiveBranch: (id) => branches.isActive(id),
    });
    const app = await buildApp({
      pingDatabase: async () => true,
      pingRedis: async () => true,
      identity: hooked,
      branches,
    });
    apps.push(app);
    return { app, store, identity: hooked };
  }

  it('aktif branşları veri listesinden döner', async () => {
    const { app } = await setup();
    const response = await app.inject({ method: 'GET', url: '/branches' });
    expect(response.statusCode).toBe(200);
    const ids = response.json().branches.map((item: { id: string }) => item.id);
    expect(ids).toEqual(expect.arrayContaining(['medicine', 'dentistry', 'anesthesia', 'enthusiast']));
    expect(response.json().branches.every((item: { active: boolean }) => item.active)).toBe(true);
  });

  it('diş hekimliği kimliğiyle kayıt olur, ad ile reddeder', async () => {
    const { app } = await setup();
    const ok = await app.inject({
      method: 'POST',
      url: '/auth/register/email',
      payload: registerBody({ branch: 'dentistry' }),
    });
    expect(ok.statusCode).toBe(201);
    expect(ok.json().profile.branch).toBe('dentistry');

    const named = await app.inject({
      method: 'POST',
      url: '/auth/register/email',
      payload: registerBody({
        email: 'ali@example.com',
        username: 'ali_med',
        branch: 'Diş Hekimliği',
      }),
    });
    expect(named.statusCode).toBe(400);
  });

  it('bilinmeyen branş kimliğini reddeder', async () => {
    const { app } = await setup();
    const response = await app.inject({
      method: 'POST',
      url: '/auth/register/email',
      payload: registerBody({ branch: 'unknown_branch' }),
    });
    expect(response.statusCode).toBe(400);
  });

  it('öneriyi kaydeder, yönetici onaylamadan listeye almaz', async () => {
    const { app } = await setup();
    const suggested = await app.inject({
      method: 'POST',
      url: '/branches/suggest',
      payload: { schema_version: 1, name: 'Perfüzyon', category: 'lisans' },
    });
    expect(suggested.statusCode).toBe(201);
    expect(suggested.json().status).toBe('inceleme_bekliyor');

    const listed = await app.inject({ method: 'GET', url: '/branches' });
    expect(listed.json().branches.some((item: { nameTr: string }) => item.nameTr === 'Perfüzyon')).toBe(false);

    const user = await app.inject({ method: 'POST', url: '/auth/register/email', payload: registerBody() });
    const denied = await app.inject({
      method: 'GET',
      url: '/branches/suggestions',
      headers: { authorization: `Bearer ${user.json().tokens.accessToken}` },
    });
    expect(denied.statusCode).toBe(403);
  });

  it('yönetici onayından sonra öneri listeye girer', async () => {
    const { app, store, identity } = await setup();
    const adminUser = await identity.registerEmail(
      registerBody({ email: 'admin@example.com', username: 'admin_med' }),
    );
    const stored = store.getUserById(adminUser.profile.id);
    if (!stored) throw new Error('admin yok');
    store.updateUser({ ...stored, role: 'admin', totpEnabled: true, totpSecret: 'aa'.repeat(20) });

    const login = await app.inject({
      method: 'POST',
      url: '/auth/login/email',
      payload: {
        email: 'admin@example.com',
        password: 'GucluParola1',
        deviceId: device,
        totp: totpCode('aa'.repeat(20)),
      },
    });
    expect(login.statusCode).toBe(200);
    const token = login.json().tokens.accessToken as string;

    const suggested = await app.inject({
      method: 'POST',
      url: '/branches/suggest',
      payload: { schema_version: 1, name: 'Perfüzyon', category: 'lisans' },
    });
    const approved = await app.inject({
      method: 'POST',
      url: '/branches/suggestions/review',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, suggestionId: suggested.json().id, decision: 'onayli' },
    });
    expect(approved.statusCode).toBe(200);
    const listed = await app.inject({ method: 'GET', url: '/branches' });
    expect(listed.json().branches.some((item: { nameTr: string }) => item.nameTr === 'Perfüzyon')).toBe(true);
  });
});
