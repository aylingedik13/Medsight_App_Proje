import { afterEach, describe, expect, it } from 'vitest';
import type { CaseGraph, RagChunk } from '@medsight/shared';
import { buildApp } from '../src/app.ts';
import { createCaseService } from '../src/cases/service.ts';
import { seededCases } from '../src/cases/seed.ts';
import { totpCode } from '../src/identity/crypto.ts';
import { createMemoryStore } from '../src/identity/memory-store.ts';
import { createIdentityService } from '../src/identity/service.ts';
import { createMockSmsAdapter } from '../src/identity/sms.ts';
import { createMemoryAuditLog } from '../src/privacy/audit.ts';

const device = 'device-case-001';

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

describe('Faz 16 vaka motoru', () => {
  const apps: Array<Awaited<ReturnType<typeof buildApp>>> = [];

  afterEach(async () => {
    await Promise.all(apps.splice(0).map((app) => app.close()));
  });

  async function setup(chunks: RagChunk[] = []) {
    const identity = createIdentityService(createMemoryStore(), createMockSmsAdapter());
    const audit = createMemoryAuditLog();
    const cases = createCaseService({
      identity,
      audit,
      listPoolChunks: () => chunks,
      listNotes: () => [],
      listCards: () => [],
    });
    const app = await buildApp({
      pingDatabase: async () => true,
      pingRedis: async () => true,
      identity,
      cases,
      audit,
    });
    apps.push(app);
    const registered = await app.inject({ method: 'POST', url: '/auth/register/email', payload: registerBody() });
    const token = registered.json().tokens.accessToken as string;
    const userId = registered.json().profile.id as string;
    return { app, token, userId, identity, cases };
  }

  async function makeAdmin(
    app: Awaited<ReturnType<typeof buildApp>>,
    identity: ReturnType<typeof createIdentityService>,
    token: string,
    userId: string,
  ) {
    const setup2fa = await app.inject({
      method: 'POST',
      url: '/auth/2fa/setup',
      headers: { authorization: `Bearer ${token}` },
    });
    const secret = setup2fa.json().secret as string;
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

  async function play(
    app: Awaited<ReturnType<typeof buildApp>>,
    token: string,
    caseId: string,
    steps: string[][],
  ) {
    const started = await app.inject({
      method: 'POST',
      url: `/cases/${caseId}/sessions`,
      headers: { authorization: `Bearer ${token}` },
    });
    expect(started.statusCode).toBe(201);
    let session = started.json() as { id: string; completed: boolean };
    for (const choiceIds of steps) {
      const answered = await app.inject({
        method: 'POST',
        url: `/cases/sessions/${session.id}/answer`,
        headers: { authorization: `Bearer ${token}` },
        payload: { schema_version: 1, choiceIds },
      });
      expect(answered.statusCode).toBe(200);
      session = answered.json() as { id: string; completed: boolean };
    }
    return session;
  }

  it('üç onaylı vaka baştan sona oynanır', async () => {
    const { app, token } = await setup();
    const listed = await app.inject({
      method: 'GET',
      url: '/cases',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(listed.json().items).toHaveLength(3);
    const nursing = await play(app, token, 'case-nursing-chest', [['a', 'b'], ['e'], ['g']]);
    const pharmacy = await play(app, token, 'case-pharmacy-review', [['a', 'b'], ['e'], ['g']]);
    const midwifery = await play(app, token, 'case-midwifery-follow', [['a', 'b'], ['e'], ['g']]);
    expect(nursing.completed).toBe(true);
    expect(pharmacy.completed).toBe(true);
    expect(midwifery.completed).toBe(true);
  });

  it('yarıda kalan vaka sürdürülür', async () => {
    const { app, token } = await setup();
    const started = await app.inject({
      method: 'POST',
      url: '/cases/case-nursing-chest/sessions',
      headers: { authorization: `Bearer ${token}` },
    });
    const sessionId = started.json().id as string;
    await app.inject({
      method: 'POST',
      url: `/cases/sessions/${sessionId}/answer`,
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, choiceIds: ['a', 'b'] },
    });
    const resumed = await app.inject({
      method: 'POST',
      url: '/cases/case-nursing-chest/sessions',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(resumed.json().id).toBe(sessionId);
    expect(resumed.json().node.id).toBe('n2');
    const open = await app.inject({
      method: 'GET',
      url: '/cases/resume',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(open.json().session.id).toBe(sessionId);
  });

  it('vaka güncellenince eski oturum eski sürümde kalır', async () => {
    const { app, token, userId, identity, cases } = await setup();
    const adminToken = await makeAdmin(app, identity, token, userId);
    const started = await app.inject({
      method: 'POST',
      url: '/cases/case-nursing-chest/sessions',
      headers: { authorization: `Bearer ${adminToken}` },
    });
    const sessionId = started.json().id as string;
    const original = seededCases[0] as CaseGraph;
    cases.publishNewVersion(adminToken, original.id, {
      ...original,
      title: 'Güncellenmiş kurgusal vaka',
      version: 2,
    });
    const answered = await app.inject({
      method: 'POST',
      url: `/cases/sessions/${sessionId}/answer`,
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { schema_version: 1, choiceIds: ['a', 'b'] },
    });
    expect(answered.json().caseVersion).toBe(1);
    expect(answered.json().title).toBe('Göğüs ağrısı ile başvuru');
    const fresh = await app.inject({
      method: 'POST',
      url: '/cases/case-pharmacy-review/sessions',
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(fresh.statusCode).toBe(201);
    const listed = await app.inject({
      method: 'GET',
      url: '/cases/case-nursing-chest',
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(listed.json().version).toBe(2);
  });

  it('etiketsiz yorum eklenemez', async () => {
    const { app, token } = await setup();
    const denied = await app.inject({
      method: 'POST',
      url: '/cases/case-nursing-chest/comments',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, text: 'İzlem sırası önemli.' },
    });
    expect(denied.statusCode).toBe(400);
    const added = await app.inject({
      method: 'POST',
      url: '/cases/case-nursing-chest/comments',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, text: 'İzlem sırası önemli.', tag: 'surec_takip' },
    });
    expect(added.statusCode).toBe(201);
    const filtered = await app.inject({
      method: 'GET',
      url: '/cases/case-nursing-chest/comments?tag=temel_bilim',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(filtered.json().items).toHaveLength(0);
  });

  it('özet kartı hiç etkinlik yokken boş durumu gösterir', async () => {
    const { app, token } = await setup();
    const summary = await app.inject({
      method: 'GET',
      url: '/cases/summary',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(summary.json().empty).toBe(true);
    expect(summary.json().solvedCount).toBe(0);
  });

  it('kaynağı havuzda olmayan vaka üretilmez', async () => {
    const { app, token, userId, identity } = await setup();
    const adminToken = await makeAdmin(app, identity, token, userId);
    const denied = await app.inject({
      method: 'POST',
      url: '/cases/drafts',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { schema_version: 1, documentId: 'yok-belge' },
    });
    expect(denied.statusCode).toBe(404);
  });

  it('taslak uzman onayı olmadan listelenmez ve kimlik taşımaz', async () => {
    const chunk: RagChunk = {
      schema_version: 1,
      document_id: 'doc-case-1',
      chunk_id: 0,
      kapsam: 'genel',
      kullanici_id: null,
      dogrulama_durumu: 'onayli',
      brans: ['nursing'],
      kaynak_turu: 'vaka_raporu',
      kaynak_url: 'https://example.edu/case-src',
      lisans_notu: 'cc-by',
      icerik:
        'Hasta adı: Ayşe Yılmaz. Tarih 12.03.2024. Ankara Hastanesi. Göğüs ağrısı kaydı tutuldu. Nabız kaydı yazılır.',
      dil: 'tr',
    };
    const { app, token, userId, identity } = await setup([chunk]);
    const adminToken = await makeAdmin(app, identity, token, userId);
    const drafted = await app.inject({
      method: 'POST',
      url: '/cases/drafts',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { schema_version: 1, documentId: 'doc-case-1' },
    });
    expect(drafted.statusCode).toBe(201);
    const draftId = drafted.json().id as string;
    const listed = await app.inject({
      method: 'GET',
      url: '/cases',
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(listed.json().items.some((item: { id: string }) => item.id === draftId)).toBe(false);
    const hidden = await app.inject({
      method: 'GET',
      url: `/cases/${draftId}`,
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(hidden.statusCode).toBe(404);
    const approved = await app.inject({
      method: 'POST',
      url: `/cases/${draftId}/approve`,
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { schema_version: 1, approved: true },
    });
    expect(approved.statusCode).toBe(200);
    expect(String(approved.json().summary).includes('Ayşe')).toBe(false);
    expect(String(approved.json().summary).includes('12.03.2024')).toBe(false);
  });
});
