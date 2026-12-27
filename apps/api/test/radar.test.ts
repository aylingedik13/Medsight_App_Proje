import { afterEach, describe, expect, it } from 'vitest';
import { RADAR_DAILY_NOTIFY_LIMIT, RADAR_SCHEMA_VERSION, seedRadarCatalog } from '@medsight/shared';
import { createMockFinsightAdapter } from '../src/radar/finsight.ts';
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
      payload: { schema_version: RADAR_SCHEMA_VERSION, itemId: 'news-tr-hygiene', channel: 'news' },
    });
    expect(first.statusCode).toBe(200);
    expect(first.json().delivered).toBe(true);
    const second = await app.inject({
      method: 'POST',
      url: '/radar/notify',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: RADAR_SCHEMA_VERSION, itemId: 'news-tr-hygiene', channel: 'news' },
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
      payload: { schema_version: RADAR_SCHEMA_VERSION, itemId: 'news-en-cardio', channel: 'news' },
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

  it('haber ve fırsat bildirimleri ayrı kanaldadır', async () => {
    const { app, token } = await setup();
    const news = await app.inject({
      method: 'POST',
      url: '/radar/notify',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: RADAR_SCHEMA_VERSION, itemId: 'news-tr-hygiene', channel: 'news' },
    });
    const opportunity = await app.inject({
      method: 'POST',
      url: '/radar/notify',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: RADAR_SCHEMA_VERSION, itemId: 'opp-staj-home', channel: 'opportunity' },
    });
    expect(news.json()).toMatchObject({ delivered: true, channel: 'news', route: 'news', mock: true });
    expect(opportunity.json()).toMatchObject({
      delivered: true,
      channel: 'opportunity',
      route: 'opportunities',
      mock: true,
    });
  });

  it('haber kanalı kapanınca fırsat bildirimi durmaz', async () => {
    const { app, token } = await setup();
    await app.inject({
      method: 'PUT',
      url: '/radar/prefs',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: RADAR_SCHEMA_VERSION,
        newsEnabled: false,
        opportunityEnabled: true,
        notifyPermission: 'granted',
        calendarPermission: 'unknown',
      },
    });
    const news = await app.inject({
      method: 'POST',
      url: '/radar/notify',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: RADAR_SCHEMA_VERSION, itemId: 'news-tr-hygiene', channel: 'news' },
    });
    const opportunity = await app.inject({
      method: 'POST',
      url: '/radar/notify',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: RADAR_SCHEMA_VERSION, itemId: 'opp-staj-home', channel: 'opportunity' },
    });
    expect(news.json()).toMatchObject({ delivered: false, reason: 'pref_off', channel: 'news' });
    expect(opportunity.json()).toMatchObject({ delivered: true, channel: 'opportunity' });
  });

  it('aynı fırsatı iki kez bildirmez', async () => {
    const { app, token } = await setup();
    const first = await app.inject({
      method: 'POST',
      url: '/radar/notify',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: RADAR_SCHEMA_VERSION, itemId: 'opp-staj-home', channel: 'opportunity' },
    });
    const second = await app.inject({
      method: 'POST',
      url: '/radar/notify',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: RADAR_SCHEMA_VERSION, itemId: 'opp-staj-home', channel: 'opportunity' },
    });
    expect(first.json().delivered).toBe(true);
    expect(second.statusCode).toBe(409);
  });

  it('bildirim türü içerikle uyuşmazsa reddeder', async () => {
    const { app, token } = await setup();
    const response = await app.inject({
      method: 'POST',
      url: '/radar/notify',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: RADAR_SCHEMA_VERSION, itemId: 'news-tr-hygiene', channel: 'opportunity' },
    });
    expect(response.statusCode).toBe(400);
  });

  it('sessiz saatlerde iki kanal da bildirim göndermez', async () => {
    const identity = createIdentityService(createMemoryStore(), createMockSmsAdapter());
    const radar = createRadarService({ identity, now: () => Date.parse('2026-12-26T20:30:00.000Z') });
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
    await app.inject({
      method: 'PUT',
      url: '/radar/prefs',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: RADAR_SCHEMA_VERSION,
        newsEnabled: true,
        opportunityEnabled: true,
        notifyPermission: 'granted',
        calendarPermission: 'unknown',
        quietHours: true,
        timeZone: 'Europe/Istanbul',
      },
    });
    const news = await app.inject({
      method: 'POST',
      url: '/radar/notify',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: RADAR_SCHEMA_VERSION, itemId: 'news-tr-hygiene', channel: 'news' },
    });
    const opportunity = await app.inject({
      method: 'POST',
      url: '/radar/notify',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: RADAR_SCHEMA_VERSION, itemId: 'opp-staj-home', channel: 'opportunity' },
    });
    expect(news.json()).toMatchObject({ delivered: false, reason: 'quiet_hours' });
    expect(opportunity.json()).toMatchObject({ delivered: false, reason: 'quiet_hours' });
  });

  it('süresi geçmiş fırsat için bildirim göndermez', async () => {
    const { app, token } = await setup();
    const response = await app.inject({
      method: 'POST',
      url: '/radar/notify',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: RADAR_SCHEMA_VERSION, itemId: 'opp-expired', channel: 'opportunity' },
    });
    expect(response.json()).toMatchObject({ delivered: false, reason: 'expired' });
  });

  it('başka branşın içeriğini bildirmez', async () => {
    const { app, token } = await setup();
    const response = await app.inject({
      method: 'POST',
      url: '/radar/notify',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: RADAR_SCHEMA_VERSION, itemId: 'news-en-cardio', channel: 'news' },
    });
    expect(response.json()).toMatchObject({ delivered: false, reason: 'branch_mismatch' });
  });

  it('günlük üst sınır her kanalda ayrıdır', async () => {
    const newsTemplate = seedRadarCatalog.find((item) => item.id === 'news-tr-hygiene');
    if (!newsTemplate) throw new Error('news template missing');
    const extraNews = Array.from({ length: RADAR_DAILY_NOTIFY_LIMIT + 1 }, (_, index) => ({
      ...newsTemplate,
      id: `news-limit-${index}`,
      fingerprint: `news-limit-${index}`,
      sourceUrl: `https://example.edu/news/limit-${index}`,
      title: `Limit haberi ${index}`,
    }));
    const identity = createIdentityService(createMemoryStore(), createMockSmsAdapter());
    const radar = createRadarService({
      identity,
      now: () => Date.parse('2026-12-26T12:00:00.000Z'),
      finsight: createMockFinsightAdapter([...seedRadarCatalog, ...extraNews]),
    });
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
    for (let index = 0; index < RADAR_DAILY_NOTIFY_LIMIT; index += 1) {
      const sent = await app.inject({
        method: 'POST',
        url: '/radar/notify',
        headers: { authorization: `Bearer ${token}` },
        payload: { schema_version: RADAR_SCHEMA_VERSION, itemId: `news-limit-${index}`, channel: 'news' },
      });
      expect(sent.json().delivered).toBe(true);
    }
    const blocked = await app.inject({
      method: 'POST',
      url: '/radar/notify',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: RADAR_SCHEMA_VERSION,
        itemId: `news-limit-${RADAR_DAILY_NOTIFY_LIMIT}`,
        channel: 'news',
      },
    });
    const opportunity = await app.inject({
      method: 'POST',
      url: '/radar/notify',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: RADAR_SCHEMA_VERSION, itemId: 'opp-staj-home', channel: 'opportunity' },
    });
    expect(blocked.json()).toMatchObject({ delivered: false, reason: 'daily_limit', channel: 'news' });
    expect(opportunity.json()).toMatchObject({ delivered: true, channel: 'opportunity' });
  });

  it('son başvuru yaklaşınca fırsat hatırlatması gider, uzak tarihte gitmez', async () => {
    const oppTemplate = seedRadarCatalog.find((item) => item.id === 'opp-staj-home');
    if (!oppTemplate) throw new Error('opportunity template missing');
    const soon = {
      ...oppTemplate,
      id: 'opp-soon',
      fingerprint: 'soon-intern-2026',
      sourceUrl: 'https://example.edu/opp/soon-intern',
      deadlineAt: '2026-12-29T12:00:00.000Z',
    };
    const identity = createIdentityService(createMemoryStore(), createMockSmsAdapter());
    const radar = createRadarService({
      identity,
      now: () => Date.parse('2026-12-26T12:00:00.000Z'),
      finsight: createMockFinsightAdapter([...seedRadarCatalog, soon]),
    });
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
    const due = await app.inject({
      method: 'POST',
      url: '/radar/notify',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: RADAR_SCHEMA_VERSION,
        itemId: 'opp-soon',
        channel: 'opportunity',
        purpose: 'deadline',
      },
    });
    const far = await app.inject({
      method: 'POST',
      url: '/radar/notify',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: RADAR_SCHEMA_VERSION,
        itemId: 'opp-staj-home',
        channel: 'opportunity',
        purpose: 'deadline',
      },
    });
    expect(due.json()).toMatchObject({ delivered: true, purpose: 'deadline', route: 'opportunities' });
    expect(far.json()).toMatchObject({ delivered: false, reason: 'reminder_not_due' });
  });

  it('sahte bildirim listesi kanal ve rotayı taşır', async () => {
    const { app, token } = await setup();
    await app.inject({
      method: 'POST',
      url: '/radar/notify',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: RADAR_SCHEMA_VERSION, itemId: 'news-tr-hygiene', channel: 'news' },
    });
    const inbox = await app.inject({
      method: 'GET',
      url: '/radar/notifications',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(inbox.statusCode).toBe(200);
    expect(inbox.json().mock).toBe(true);
    expect(inbox.json().items[0]).toMatchObject({ channel: 'news', route: 'news', itemId: 'news-tr-hygiene' });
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
