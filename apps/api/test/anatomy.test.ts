import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.ts';
import { createMemoryStore } from '../src/identity/memory-store.ts';
import { createIdentityService } from '../src/identity/service.ts';
import { createMockSmsAdapter } from '../src/identity/sms.ts';

const device = 'device-anatomy-001';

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

describe('Faz 12 anatomi stüdyosu', () => {
  const apps: Array<Awaited<ReturnType<typeof buildApp>>> = [];

  afterEach(async () => {
    await Promise.all(apps.splice(0).map((app) => app.close()));
  });

  async function setup() {
    const identity = createIdentityService(createMemoryStore(), createMockSmsAdapter());
    const app = await buildApp({
      pingDatabase: async () => true,
      pingRedis: async () => true,
      identity,
    });
    apps.push(app);
    const registered = await app.inject({ method: 'POST', url: '/auth/register/email', payload: registerBody() });
    const token = registered.json().tokens.accessToken as string;
    return { app, token };
  }

  it('doğrulanmış sahneyi listeler ve kaydı sahibine yazar', async () => {
    const { app, token } = await setup();
    const listed = await app.inject({
      method: 'GET',
      url: '/anatomy/scenes',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(listed.statusCode).toBe(200);
    expect(listed.json().scenes[0]).toMatchObject({ id: 'heart', license: 'CC0-1.0', verified: true });

    const scene = await app.inject({
      method: 'GET',
      url: '/anatomy/scenes/heart',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(scene.statusCode).toBe(200);
    expect(scene.json().model.pins).toHaveLength(2);

    const saved = await app.inject({
      method: 'POST',
      url: '/anatomy/saves',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: 1,
        modelId: 'heart',
        zoom: 1.5,
        view: '2d',
        layers: [
          { id: 'myocardium', visible: true, opacity: 1 },
          { id: 'vessels', visible: true, opacity: 0.5 },
          { id: 'valves', visible: false, opacity: 1 },
        ],
        pins: scene.json().model.pins.map((pin: { note: string }) => ({ ...pin, note: 'eğitim notu' })),
      },
    });
    expect(saved.statusCode).toBe(200);
    expect(saved.json().state.pins[0].note).toBe('eğitim notu');
  });

  it('eşleşmeyen konuda 3D açmaz ve oturumsuz isteği reddeder', async () => {
    const { app, token } = await setup();
    const miss = await app.inject({
      method: 'POST',
      url: '/anatomy/match',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, query: 'karaciğer' },
    });
    expect(miss.statusCode).toBe(200);
    expect(miss.json()).toMatchObject({ reason: 'no_verified_model', open3d: false, modelId: null });

    const unknown = await app.inject({
      method: 'GET',
      url: '/anatomy/scenes/liver',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(unknown.statusCode).toBe(404);

    const anon = await app.inject({ method: 'GET', url: '/anatomy/scenes' });
    expect(anon.statusCode).toBe(401);
  });
});
