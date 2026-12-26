import { afterEach, describe, expect, it } from 'vitest';
import { STAFF_SCHEMA_VERSION } from '@medsight/shared';
import { buildApp } from '../src/app.ts';
import { createMemoryStore } from '../src/identity/memory-store.ts';
import { createIdentityService } from '../src/identity/service.ts';
import { createMockSmsAdapter } from '../src/identity/sms.ts';
import { createStaffService } from '../src/staff/service.ts';

const device = 'device-staff-001';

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

describe('Faz 17 çalışan araçları', () => {
  const apps: Array<Awaited<ReturnType<typeof buildApp>>> = [];

  afterEach(async () => {
    await Promise.all(apps.splice(0).map((app) => app.close()));
  });

  async function setup() {
    const identity = createIdentityService(createMemoryStore(), createMockSmsAdapter());
    const staff = createStaffService({ identity, now: () => Date.parse('2026-12-26') });
    const app = await buildApp({
      pingDatabase: async () => true,
      pingRedis: async () => true,
      identity,
      staff,
    });
    apps.push(app);
    const registered = await app.inject({ method: 'POST', url: '/auth/register/email', payload: registerBody() });
    const token = registered.json().tokens.accessToken as string;
    return { app, token, staff };
  }

  it('rehber listesinde kurum, sürüm ve tarih görünür', async () => {
    const { app, token } = await setup();
    const response = await app.inject({
      method: 'GET',
      url: '/staff/guides',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(response.statusCode).toBe(200);
    const item = response.json().items.find((guide: { id: string }) => guide.id === 'guide-hand-hygiene');
    expect(item.institution).toBeTruthy();
    expect(item.version).toBeTruthy();
    expect(item.publishedAt).toBeTruthy();
    expect(item.expired).toBe(false);
  });

  it('süresi geçmiş rehberde uyarı döner', async () => {
    const { app, token } = await setup();
    const response = await app.inject({
      method: 'GET',
      url: '/staff/guides/guide-isolation-old',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(response.statusCode).toBe(200);
    expect(response.json().expired).toBe(true);
    expect(response.json().warning).toMatch(/süresi geçmiş/i);
  });

  it('devir notuna ad veya protokol yazılınca engeller', async () => {
    const { app, token } = await setup();
    const blockedName = await app.inject({
      method: 'POST',
      url: '/staff/handover',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: STAFF_SCHEMA_VERSION, task: 'Hasta adı Ayşe Yılmaz kontrol' },
    });
    expect(blockedName.statusCode).toBe(422);
    expect(blockedName.json().categories).toContain('name');
    expect(JSON.stringify(blockedName.json())).not.toMatch(/Ayşe/);

    const blockedProtocol = await app.inject({
      method: 'POST',
      url: '/staff/handover',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: STAFF_SCHEMA_VERSION, task: 'Protokol 445566 bak' },
    });
    expect(blockedProtocol.statusCode).toBe(422);
    expect(blockedProtocol.json().categories).toContain('protocol');

    const ok = await app.inject({
      method: 'POST',
      url: '/staff/handover',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: STAFF_SCHEMA_VERSION, task: 'Pansuman arabasını kontrol et' },
    });
    expect(ok.statusCode).toBe(201);
  });

  it('desteklenmeyen dilde yazılı telaffuza döner', async () => {
    const { app, token } = await setup();
    const response = await app.inject({
      method: 'POST',
      url: '/staff/pronounce',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: STAFF_SCHEMA_VERSION,
        text: 'keyfim yok',
        lang: 'und',
        speechAllowed: true,
      },
    });
    expect(response.statusCode).toBe(200);
    expect(response.json().mode).toBe('text');
    expect(response.json().reason).toBe('unsupported');
  });

  it('giriş yokken çalışan araçlarını açmaz', async () => {
    const { app } = await setup();
    const response = await app.inject({ method: 'GET', url: '/staff/guides' });
    expect(response.statusCode).toBe(401);
  });
});
