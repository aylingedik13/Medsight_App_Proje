import { afterEach, describe, expect, it } from 'vitest';
import { RADAR_SCHEMA_VERSION } from '@medsight/shared';
import { buildApp } from '../src/app.ts';
import { createMemoryStore } from '../src/identity/memory-store.ts';
import { createIdentityService } from '../src/identity/service.ts';
import { createMockSmsAdapter } from '../src/identity/sms.ts';
import { createRadarService } from '../src/radar/service.ts';

const device = 'device-radar-001';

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

describe('Faz 18 haber ve fırsat akışı', () => {
  const apps: Array<Awaited<ReturnType<typeof buildApp>>> = [];

  afterEach(async () => {
    await Promise.all(apps.splice(0).map((app) => app.close()));
  });

  async function setup() {
    const identity = createIdentityService(createMemoryStore(), createMockSmsAdapter());
    const radar = createRadarService({ identity, now: () => Date.parse('2026-12-26T12:00:00.000Z') });
    await radar.ready;
    const app = await buildApp({
      pingDatabase: async () => true,
      pingRedis: async () => true,
      identity,
      radar,
    });
    apps.push(app);
    const registered = await app.inject({ method: 'POST', url: '/auth/register/email', payload: registerBody() });
    const token = registered.json().tokens.accessToken as string;
    return { app, token, radar };
  }

  it('haber listesinde kaynak, tarih ve doğrulama görünür', async () => {
    const { app, token } = await setup();
    const response = await app.inject({
      method: 'GET',
      url: '/news?filter=all&timeZone=Europe/Istanbul',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(response.statusCode).toBe(200);
    const item = response.json().items.find((entry: { id: string }) => entry.id === 'news-tr-hygiene');
    expect(item.sourceName).toBeTruthy();
    expect(item.sourceUrl).toMatch(/^https:/);
    expect(item.publishedLabel).toBeTruthy();
    expect(item.verified).toBe(true);
  });

  it('haber tarihi seçilen dile göre biçimlenir', async () => {
    const { app, token } = await setup();
    const turkish = await app.inject({
      method: 'GET',
      url: '/news?filter=all&timeZone=Europe/Istanbul&locale=tr',
      headers: { authorization: `Bearer ${token}` },
    });
    const english = await app.inject({
      method: 'GET',
      url: '/news?filter=all&timeZone=Europe/Istanbul&locale=en',
      headers: { authorization: `Bearer ${token}` },
    });
    const trItem = turkish.json().items.find((entry: { id: string }) => entry.id === 'news-tr-hygiene');
    const enItem = english.json().items.find((entry: { id: string }) => entry.id === 'news-tr-hygiene');
    expect(trItem.publishedLabel).toBeTruthy();
    expect(enItem.publishedLabel).toBeTruthy();
    expect(trItem.publishedLabel).not.toBe(enItem.publishedLabel);
  });

  it('doğrulanamayan haberi yayınlamaz', async () => {
    const { app, token } = await setup();
    const response = await app.inject({
      method: 'GET',
      url: '/news',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(response.json().items.some((entry: { id: string }) => entry.id === 'news-unverified')).toBe(false);
  });

  it('sponsorlu haberi etiketsiz yayınlamaz', async () => {
    const { app, token } = await setup();
    const response = await app.inject({
      method: 'GET',
      url: '/news',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(response.json().items.some((entry: { id: string }) => entry.id === 'news-unlabeled-ad')).toBe(false);
    const sponsored = response.json().items.find((entry: { id: string }) => entry.id === 'news-sponsored');
    expect(sponsored.sponsored).toBe(true);
    expect(sponsored.labeledSponsored).toBe(true);
  });

  it('aynı haberi iki kez bildirmez', async () => {
    const { app, token } = await setup();
    const first = await app.inject({
      method: 'POST',
      url: '/radar/notify',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: RADAR_SCHEMA_VERSION, itemId: 'news-tr-hygiene' },
    });
    expect(first.statusCode).toBe(200);
    expect(first.json().delivered).toBe(true);
    const second = await app.inject({
      method: 'POST',
      url: '/radar/notify',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: RADAR_SCHEMA_VERSION, itemId: 'news-tr-hygiene' },
    });
    expect(second.statusCode).toBe(409);
  });

  it('geçmiş son başvuruda takvim eklemez', async () => {
    const { app, token } = await setup();
    const list = await app.inject({
      method: 'GET',
      url: '/opportunities',
      headers: { authorization: `Bearer ${token}` },
    });
    const expired = list.json().items.find((entry: { id: string }) => entry.id === 'opp-expired');
    expect(expired.expired).toBe(true);
    const calendar = await app.inject({
      method: 'POST',
      url: '/opportunities/opp-expired/calendar',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: RADAR_SCHEMA_VERSION, timeZone: 'Europe/Istanbul' },
    });
    expect(calendar.statusCode).toBe(422);
  });

  it('izin reddedilince bildirim göndermez ve liste durur', async () => {
    const { app, token } = await setup();
    const prefs = await app.inject({
      method: 'PUT',
      url: '/radar/prefs',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: RADAR_SCHEMA_VERSION,
        newsEnabled: true,
        opportunityEnabled: true,
        notifyPermission: 'denied',
        calendarPermission: 'denied',
      },
    });
    expect(prefs.statusCode).toBe(200);
    const notify = await app.inject({
      method: 'POST',
      url: '/radar/notify',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: RADAR_SCHEMA_VERSION, itemId: 'news-en-cardio' },
    });
    expect(notify.statusCode).toBe(200);
    expect(notify.json().delivered).toBe(false);
    const news = await app.inject({
      method: 'GET',
      url: '/news',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(news.statusCode).toBe(200);
    expect(news.json().items.length).toBeGreaterThan(0);
  });

  it('oturum yoksa 401 döner', async () => {
    const { app } = await setup();
    const response = await app.inject({ method: 'GET', url: '/news' });
    expect(response.statusCode).toBe(401);
  });

  it('fırsat listesinde tür filtresi istemez', async () => {
    const { app, token } = await setup();
    const response = await app.inject({
      method: 'GET',
      url: '/opportunities',
      headers: { authorization: `Bearer ${token}` },
    });
    const kinds = new Set(response.json().items.map((entry: { kind: string }) => entry.kind));
    expect(kinds.has('burs')).toBe(true);
    expect(kinds.has('staj')).toBe(true);
    expect(kinds.has('konferans')).toBe(true);
  });
});
