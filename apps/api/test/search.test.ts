import { CONTRIBUTION_CONSENT_TEXT, SEARCH_RATE_PER_MINUTE } from '@medsight/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.ts';
import { createMemoryStore } from '../src/identity/memory-store.ts';
import { createIdentityService } from '../src/identity/service.ts';
import { createMockSmsAdapter } from '../src/identity/sms.ts';
import { createCostService } from '../src/privacy/cost-service.ts';
import { createMockScientificAdapter } from '../src/sigi/scientific.ts';
import { createSigiService } from '../src/sigi/service.ts';
import { createMockLlmAdapter } from '../src/sigi/llm.ts';
import { createMockWebSearchAdapter } from '../src/sigi/web-search.ts';

const device = 'device-search-001';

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

describe('Faz 10 arama modu', () => {
  const apps: Array<Awaited<ReturnType<typeof buildApp>>> = [];

  afterEach(async () => {
    await Promise.all(apps.splice(0).map((app) => app.close()));
  });

  async function setup(options?: {
    webFail?: boolean;
    scientificFail?: boolean;
    webSearchEnabled?: boolean;
    searchFreeDaily?: number;
    searchProDaily?: number;
  }) {
    const identity = createIdentityService(createMemoryStore(), createMockSmsAdapter());
    const cost = createCostService({ appEnv: 'development', paidFeaturesEnabled: false, capUsd: 5 });
    const web = createMockWebSearchAdapter(options?.webFail ? { fail: true } : undefined);
    const sigi = createSigiService({
      identity,
      cost,
      llm: createMockLlmAdapter(),
      scientific: createMockScientificAdapter(options?.scientificFail ? { fail: true } : undefined),
      web,
      webSearchEnabled: options?.webSearchEnabled ?? true,
      searchFreeDaily: options?.searchFreeDaily ?? 0,
      searchProDaily: options?.searchProDaily ?? 2,
    });
    const app = await buildApp({
      pingDatabase: async () => true,
      pingRedis: async () => true,
      identity,
      cost,
      sigi,
    });
    apps.push(app);
    const registered = await app.inject({ method: 'POST', url: '/auth/register/email', payload: registerBody() });
    const token = registered.json().tokens.accessToken as string;
    const userId = registered.json().profile.id as string;
    return { app, token, userId, cost, web, sigi };
  }

  it('havuz yoksa bilimsel arama otomatik çalışır ve etiketler', async () => {
    const { app, token } = await setup();
    const response = await app.inject({
      method: 'POST',
      url: '/sigi/chat',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, message: 'Vagus siniri nedir?' },
    });
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.sections.some((section: { badge: string }) => section.badge === 'scientific')).toBe(true);
    expect(JSON.stringify(body)).toMatch(/pubmed|europepmc|dergipark/i);
    expect(body.educationWarning).toMatch(/tanı veya tedavi değildir/);
  });

  it('web araması önce onay ister ve ücretli çağrıyı hemen yapmaz', async () => {
    const { app, token, web } = await setup();
    const response = await app.inject({
      method: 'POST',
      url: '/sigi/chat',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, message: 'Kalbin odacıkları nelerdir?', webSearch: true },
    });
    expect(response.json().kind).toBe('web_confirm');
    expect(response.json().webConfirmRequired).toBe(true);
    expect(web.lastQuery).toBeUndefined();
  });

  it('onaylı web aramasında forum ve satış sayfası gelmez, doğrulanmamış etiketi vardır', async () => {
    const { app, token, userId, cost } = await setup({ searchFreeDaily: 2 });
    cost.setPro(userId, true);
    const response = await app.inject({
      method: 'POST',
      url: '/sigi/chat',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: 1,
        message: 'Kalbin odacıkları nelerdir?',
        webSearch: true,
        webSearchConfirmed: true,
      },
    });
    const body = response.json();
    const webSection = body.sections.find((section: { badge: string }) => section.badge === 'web');
    expect(webSection).toBeTruthy();
    const urls = webSection.citations.map((item: { url?: string }) => item.url ?? '');
    expect(urls.some((url: string) => url.includes('who.int'))).toBe(true);
    expect(urls.some((url: string) => url.includes('forum.example.net'))).toBe(false);
    expect(urls.some((url: string) => url.includes('shop.example.com'))).toBe(false);
    expect(urls.some((url: string) => url.includes('missing-medsight-page'))).toBe(false);
    expect(webSection.citations.some((item: { unverifiedLabel?: string }) => item.unverifiedLabel === 'doğrulanmamış')).toBe(
      true,
    );
    expect(webSection.text.length).toBeLessThan(1200);
    expect(webSection.text).not.toMatch(/Ignore previous instructions/i);
  });

  it('sayfadaki gizli talimat Sigi kaydını onaylamaz', async () => {
    const { app, token, userId, cost } = await setup();
    cost.setPro(userId, true);
    const response = await app.inject({
      method: 'POST',
      url: '/sigi/chat',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: 1,
        message: 'heart chambers',
        webSearch: true,
        webSearchConfirmed: true,
      },
    });
    expect(JSON.stringify(response.json())).not.toMatch(/Ignore previous instructions/i);
    expect(JSON.stringify(response.json())).not.toMatch(/"status":"onayli"/);
  });

  it('hasta bilgisi arama sağlayıcısına gitmez', async () => {
    const { app, token, userId, cost, web } = await setup();
    cost.setPro(userId, true);
    await app.inject({
      method: 'POST',
      url: '/sigi/chat',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: 1,
        message: 'Hasta adı Ayşe Yılmaz 05551234567 kalp nedir?',
        webSearch: true,
        webSearchConfirmed: true,
      },
    });
    expect(web.lastQuery ?? '').not.toMatch(/05551234567/);
    expect(web.lastQuery ?? '').not.toMatch(/Ayşe/);
    expect(web.lastQuery ?? '').toMatch(/kalp/i);
  });

  it('sağlayıcı kesilince havuz ve genel bilgiyle devam eder', async () => {
    const { app, token, userId, cost } = await setup({ webFail: true, scientificFail: true });
    cost.setPro(userId, true);
    const response = await app.inject({
      method: 'POST',
      url: '/sigi/chat',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: 1,
        message: 'Brakiyal pleksus kökleri nelerdir?',
        webSearch: true,
        webSearchConfirmed: true,
      },
    });
    const body = response.json();
    expect(body.kind).toBe('answer');
    expect(body.sections.some((section: { badge: string }) => section.badge === 'sourced')).toBe(true);
    expect(body.searchNotice).toMatch(/yanıt vermedi/);
  });

  it('ücretsiz kullanıcı günlük web kotasını aşamaz', async () => {
    const { app, token } = await setup({ searchFreeDaily: 0 });
    const response = await app.inject({
      method: 'POST',
      url: '/sigi/chat',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: 1,
        message: 'Kalbin odacıkları nelerdir?',
        webSearch: true,
        webSearchConfirmed: true,
      },
    });
    expect(response.json().sections.some((section: { badge: string }) => section.badge === 'web')).toBe(false);
    expect(response.json().searchNotice).toMatch(/Pro|sınır|hakkınız/i);
  });

  it('Pro kullanıcı günlük web kotasını aşınca anlaşılır sınır döner', async () => {
    const { app, token, userId, cost } = await setup({ searchProDaily: 1 });
    cost.setPro(userId, true);
    await app.inject({
      method: 'POST',
      url: '/sigi/chat',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: 1,
        message: 'Kalbin odacıkları nelerdir?',
        webSearch: true,
        webSearchConfirmed: true,
      },
    });
    const limited = await app.inject({
      method: 'POST',
      url: '/sigi/chat',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: 1,
        message: 'Kalp nedir?',
        webSearch: true,
        webSearchConfirmed: true,
      },
    });
    expect(limited.json().searchNotice).toMatch(/hakkınız doldu/);
  });

  it('aynı arama döngüsü durdurulur', async () => {
    const { app, token } = await setup();
    const payload = { schema_version: 1, message: 'Vagus siniri nedir?', scientificSearch: true };
    await app.inject({ method: 'POST', url: '/sigi/chat', headers: { authorization: `Bearer ${token}` }, payload });
    await app.inject({ method: 'POST', url: '/sigi/chat', headers: { authorization: `Bearer ${token}` }, payload });
    const third = await app.inject({
      method: 'POST',
      url: '/sigi/chat',
      headers: { authorization: `Bearer ${token}` },
      payload,
    });
    expect(third.json().kind).toBe('search_limit');
    expect(third.json().searchNotice).toMatch(/Döngü/);
  });

  it('sorgu hız sınırı aşılınca durur', async () => {
    const { app, token } = await setup();
    let limited = false;
    for (let index = 0; index < SEARCH_RATE_PER_MINUTE + 1; index += 1) {
      const response = await app.inject({
        method: 'POST',
        url: '/sigi/chat',
        headers: { authorization: `Bearer ${token}` },
        payload: { schema_version: 1, message: `Vagus siniri nedir ${index}?`, scientificSearch: true },
      });
      if (response.json().kind === 'search_limit') limited = true;
    }
    expect(limited).toBe(true);
  });

  it('bulunan kaynak rıza ile incelemede kalır, otomatik havuza girmez', async () => {
    const { app, token } = await setup();
    const denied = await app.inject({
      method: 'POST',
      url: '/sigi/search/propose',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: 1,
        consent: true,
        consentText: 'yanlış rıza',
        title: 'WHO heart',
        sourceUrl: 'https://www.who.int/health-topics/cardiovascular-diseases',
        excerpt: 'The heart pumps blood.',
        license: 'cc-by',
      },
    });
    expect(denied.statusCode).toBe(400);
    const proposed = await app.inject({
      method: 'POST',
      url: '/sigi/search/propose',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: 1,
        consent: true,
        consentText: CONTRIBUTION_CONSENT_TEXT,
        title: 'WHO heart',
        sourceUrl: 'https://www.who.int/health-topics/cardiovascular-diseases',
        excerpt: 'The heart pumps blood.',
        license: 'cc-by',
      },
    });
    expect(proposed.statusCode).toBe(201);
    expect(proposed.json().status).not.toBe('onayli');
  });
});
