import { afterEach, describe, expect, it } from 'vitest';
import { SCHOLARSHIP_SCHEMA_VERSION } from '@medsight/shared';
import { buildApp } from '../src/app.ts';
import { createMemoryStore } from '../src/identity/memory-store.ts';
import { createIdentityService } from '../src/identity/service.ts';
import { createMockSmsAdapter } from '../src/identity/sms.ts';
import { createScholarshipService } from '../src/scholarships/service.ts';

const device = 'device-scholarship-001';

function registerBody() {
  return {
    email: 'burs@example.com',
    password: 'GucluParola1',
    username: 'burs_med',
    displayName: 'Burs Deneme',
    declaredRole: 'student',
    branch: 'nursing',
    adultConfirmed: true,
    deviceId: device,
  };
}

describe('Faz 21 burs verenler API', () => {
  const apps: Array<Awaited<ReturnType<typeof buildApp>>> = [];

  afterEach(async () => {
    await Promise.all(apps.splice(0).map((app) => app.close()));
  });

  async function setup() {
    const identity = createIdentityService(createMemoryStore(), createMockSmsAdapter());
    const scholarships = createScholarshipService({ identity });
    const app = await buildApp({
      pingDatabase: async () => true,
      pingRedis: async () => true,
      identity,
      scholarships,
    });
    apps.push(app);
    const registered = await app.inject({ method: 'POST', url: '/auth/register/email', payload: registerBody() });
    const token = registered.json().tokens.accessToken as string;
    return { app, token };
  }

  it('giriş yapan kullanıcıya yalnızca doğrulanmış örnek kurumları verir', async () => {
    const { app, token } = await setup();
    const response = await app.inject({
      method: 'GET',
      url: '/scholarship-providers?locale=tr',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(response.statusCode).toBe(200);
    const body = response.json() as {
      items: Array<{ id: string; name: string; officialUrl: string; sample: boolean; lastVerifiedAt: string }>;
    };
    expect(body.items.map((item) => item.id)).toEqual(['sample-provider-campus', 'sample-provider-clinic']);
    expect(body.items.every((item) => item.sample)).toBe(true);
    expect(body.items.every((item) => item.officialUrl.startsWith('https://'))).toBe(true);
    expect(body.items[0]?.name).toBe('Örnek Kampüs Burs Masası');
    expect(body.items[0]?.lastVerifiedAt).toBeTruthy();
    expect(body.items.every((item) => !('studentEmail' in item) && !('paymentUrl' in item) && !('iban' in item))).toBe(
      true,
    );
  });

  it('İngilizce listede örnek kurum adını İngilizce döner', async () => {
    const { app, token } = await setup();
    const response = await app.inject({
      method: 'GET',
      url: '/scholarship-providers?locale=en',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(response.json().items[0].name).toBe('Sample Campus Scholarship Desk');
  });

  it('giriş yokken liste vermez', async () => {
    const { app } = await setup();
    const response = await app.inject({ method: 'GET', url: '/scholarship-providers' });
    expect(response.statusCode).toBe(401);
  });

  it('geçersiz sorguyu reddeder', async () => {
    const { app, token } = await setup();
    const response = await app.inject({
      method: 'GET',
      url: `/scholarship-providers?schema_version=${SCHOLARSHIP_SCHEMA_VERSION + 1}`,
      headers: { authorization: `Bearer ${token}` },
    });
    expect(response.statusCode).toBe(400);
  });
});
