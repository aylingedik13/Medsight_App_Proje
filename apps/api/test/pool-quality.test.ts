import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.ts';
import { totpCode } from '../src/identity/crypto.ts';
import { createMemoryStore } from '../src/identity/memory-store.ts';
import { createIdentityService } from '../src/identity/service.ts';
import { createMockSmsAdapter } from '../src/identity/sms.ts';
import { createMemoryAuditLog } from '../src/privacy/audit.ts';
import { createCostService } from '../src/privacy/cost-service.ts';

const device = 'device-pool-001';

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

describe('havuz kalite ve inceleme', () => {
  const apps: Array<Awaited<ReturnType<typeof buildApp>>> = [];

  afterEach(async () => {
    await Promise.all(apps.splice(0).map((app) => app.close()));
  });

  async function setup() {
    const identity = createIdentityService(createMemoryStore(), createMockSmsAdapter());
    const cost = createCostService({ appEnv: 'development', paidFeaturesEnabled: false, capUsd: 5 });
    const audit = createMemoryAuditLog();
    const app = await buildApp({
      pingDatabase: async () => true,
      pingRedis: async () => true,
      identity,
      cost,
      audit,
    });
    apps.push(app);
    const registered = await app.inject({ method: 'POST', url: '/auth/register/email', payload: registerBody() });
    const token = registered.json().tokens.accessToken as string;
    const userId = registered.json().profile.id as string;
    return { app, token, userId, identity, audit };
  }

  async function makeAdmin(
    app: Awaited<ReturnType<typeof buildApp>>,
    identity: ReturnType<typeof createIdentityService>,
    token: string,
    userId: string,
  ) {
    const setupTotp = await app.inject({
      method: 'POST',
      url: '/auth/2fa/setup',
      headers: { authorization: `Bearer ${token}` },
    });
    const secret = setupTotp.json().secret as string;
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

  it('sohbet adayı inceleme bekler ve onaylanmadan yanıtta yoktur', async () => {
    const { app, token, identity, userId } = await setup();
    const created = await app.inject({
      method: 'POST',
      url: '/sigi/pool/from-chat',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: 1,
        title: 'Karaciğer lobları',
        text: 'Karaciğer sağ ve sol lobdan oluşur.',
        sourceUrl: 'https://example.edu/liver',
        license: 'cc-by',
        doi: '10.0000/medsight.catalog.liver',
        pmid: '30000009',
      },
    });
    expect(created.statusCode).toBe(201);
    expect(created.json().status).toBe('inceleme_bekliyor');
    expect(created.json().origin).toBe('chat');
    const before = await app.inject({
      method: 'POST',
      url: '/sigi/chat',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, message: 'Karaciğer lobları nelerdir?' },
    });
    expect(JSON.stringify(before.json())).not.toContain('Karaciğer sağ ve sol lobdan oluşur.');

    const adminToken = await makeAdmin(app, identity, token, userId);
    const queue = await app.inject({
      method: 'GET',
      url: '/sigi/pool/review-queue',
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(queue.statusCode).toBe(200);
    expect(queue.json().records.some((item: { id: string }) => item.id === created.json().id)).toBe(true);

    await app.inject({
      method: 'POST',
      url: '/sigi/pool/review',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { schema_version: 1, recordId: created.json().id, decision: 'onayli', reason: 'Kaynak uygun' },
    });
    const after = await app.inject({
      method: 'POST',
      url: '/sigi/chat',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { schema_version: 1, message: 'Karaciğer lobları nelerdir?' },
    });
    expect(after.json().sections[0].badge).toBe('sourced');
  });

  it('paylaşım adayı kullanıcının durum listesinde görünür', async () => {
    const { app, token } = await setup();
    const created = await app.inject({
      method: 'POST',
      url: '/sigi/pool/from-share',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: 1,
        title: 'Böbrek süzmesi',
        text: 'Böbrek kanı süzer.',
        sourceUrl: 'https://example.edu/kidney',
        license: 'cc-by',
        doi: '10.0000/medsight.catalog.kidney',
        pmid: '30000010',
      },
    });
    expect(created.statusCode).toBe(201);
    const mine = await app.inject({
      method: 'GET',
      url: '/sigi/pool/mine',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(mine.json().pending).toBe(1);
    expect(mine.json().records[0].origin).toBe('share');
    expect(mine.json().records[0].status).toBe('inceleme_bekliyor');
  });

  it('standart kullanıcı inceleme kuyruğunu ve onayı kullanamaz', async () => {
    const { app, token } = await setup();
    const queue = await app.inject({
      method: 'GET',
      url: '/sigi/pool/review-queue',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(queue.statusCode).toBe(403);
    const review = await app.inject({
      method: 'POST',
      url: '/sigi/pool/review',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, recordId: 'src-pending-hidden', decision: 'onayli' },
    });
    expect(review.statusCode).toBe(403);
  });

  it('kişisel veri sohbet adayına giremez', async () => {
    const { app, token } = await setup();
    const blocked = await app.inject({
      method: 'POST',
      url: '/sigi/pool/from-chat',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: 1,
        title: 'Hasta notu',
        text: 'Hasta protokol 12345 ve telefon 05551234567',
        sourceUrl: 'https://example.edu/source',
        license: 'cc-by',
      },
    });
    expect(blocked.statusCode).toBe(422);
  });

  it('lisanssız paylaşım reddedilir', async () => {
    const { app, token } = await setup();
    const blocked = await app.inject({
      method: 'POST',
      url: '/sigi/pool/from-share',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: 1,
        title: 'Kapalı kaynak',
        text: 'Eğitim notu.',
        sourceUrl: 'https://example.edu/closed',
        license: 'unknown',
      },
    });
    expect(blocked.statusCode).toBe(422);
  });

  it('çelişen onaylı kayıtlar işaretlenir ve yanıttan düşer', async () => {
    const { app, token, identity, userId } = await setup();
    const adminToken = await makeAdmin(app, identity, token, userId);
    const first = await app.inject({
      method: 'POST',
      url: '/sigi/pool/from-chat',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: {
        schema_version: 1,
        title: 'dalak',
        text: 'Dalak tek parçadır.',
        sourceUrl: 'https://example.edu/spleen-a',
        license: 'cc-by',
        doi: '10.0000/medsight.catalog.spleen-a',
        pmid: '30000021',
      },
    });
    const second = await app.inject({
      method: 'POST',
      url: '/sigi/pool/from-chat',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: {
        schema_version: 1,
        title: 'dalak',
        text: 'Dalak iki parçadır.',
        sourceUrl: 'https://example.edu/spleen-b',
        license: 'cc-by',
        doi: '10.0000/medsight.catalog.spleen-b',
        pmid: '30000022',
      },
    });
    await app.inject({
      method: 'POST',
      url: '/sigi/pool/review',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { schema_version: 1, recordId: first.json().id, decision: 'onayli', reason: 'Kaynak uygun' },
    });
    await app.inject({
      method: 'POST',
      url: '/sigi/pool/review',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { schema_version: 1, recordId: second.json().id, decision: 'onayli', reason: 'Kaynak uygun' },
    });
    const quality = await app.inject({
      method: 'POST',
      url: '/sigi/pool/quality-check',
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(quality.json().contradictions.length).toBeGreaterThan(0);
    const answer = await app.inject({
      method: 'POST',
      url: '/sigi/chat',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { schema_version: 1, message: 'dalak nedir?' },
    });
    expect(JSON.stringify(answer.json())).not.toContain('Dalak tek parçadır.');
    expect(JSON.stringify(answer.json())).not.toContain('Dalak iki parçadır.');
  });

  it('referans yenileme denetim kaydına yazılır', async () => {
    const { app, token, identity, userId, audit } = await setup();
    const adminToken = await makeAdmin(app, identity, token, userId);
    const refreshed = await app.inject({
      method: 'POST',
      url: '/sigi/pool/refresh',
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(refreshed.statusCode).toBe(200);
    expect(refreshed.json().checked).toBeGreaterThan(0);
    expect(audit.list().some((event) => event.action === 'pool.refresh')).toBe(true);
  });

  it('onay gerekçesiz reddedilir ve denetim kaydına yazılır', async () => {
    const { app, token, identity, userId, audit } = await setup();
    const created = await app.inject({
      method: 'POST',
      url: '/sigi/pool/from-chat',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: 1,
        title: 'Akciğer lobları',
        text: 'Sağ akciğer üç lobludur.',
        sourceUrl: 'https://example.edu/lung',
        license: 'cc-by',
        doi: '10.0000/medsight.catalog.lung',
        pmid: '30000040',
      },
    });
    expect(created.statusCode).toBe(201);
    const adminToken = await makeAdmin(app, identity, token, userId);
    const missing = await app.inject({
      method: 'POST',
      url: '/sigi/pool/review',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { schema_version: 1, recordId: created.json().id, decision: 'onayli' },
    });
    expect(missing.statusCode).toBe(400);
    const reviewed = await app.inject({
      method: 'POST',
      url: '/sigi/pool/review',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: {
        schema_version: 1,
        recordId: created.json().id,
        decision: 'reddedildi',
        reason: 'Kaynak yetersiz',
      },
    });
    expect(reviewed.statusCode).toBe(200);
    const listed = await app.inject({
      method: 'GET',
      url: '/sigi/pool/audit',
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(listed.statusCode).toBe(200);
    expect(listed.json().events.some((event: { detail: string }) => event.detail.includes('Kaynak yetersiz'))).toBe(
      true,
    );
    expect(audit.list().some((event) => event.action === 'pool.review' && event.detail.includes('Kaynak yetersiz'))).toBe(
      true,
    );
    const mine = await app.inject({
      method: 'GET',
      url: '/sigi/pool/mine',
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(mine.statusCode).toBe(200);
    expect(mine.json().records[0].status).toBe('reddedildi');
    expect(mine.json().records[0].reviewNote).toBe('Kaynak yetersiz');
  });

  it('2FA olmayan yönetici inceleme kuyruğunu ve denetim kaydını göremez', async () => {
    const { app, token, identity, userId } = await setup();
    const user = identity.store.getUserById(userId);
    expect(user).toBeTruthy();
    if (!user) return;
    identity.store.updateUser({ ...user, role: 'admin', totpEnabled: false });
    const queue = await app.inject({
      method: 'GET',
      url: '/sigi/pool/review-queue',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(queue.statusCode).toBe(403);
    const auditList = await app.inject({
      method: 'GET',
      url: '/sigi/pool/audit',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(auditList.statusCode).toBe(403);
  });

  it('inceleme kuyruğu yalnızca bekleyen kayıtları listeler', async () => {
    const { app, token, identity, userId } = await setup();
    const created = await app.inject({
      method: 'POST',
      url: '/sigi/pool/from-share',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: 1,
        title: 'Mide asidi',
        text: 'Mide asidi sindirime yardım eder.',
        sourceUrl: 'https://example.edu/stomach',
        license: 'cc-by',
        doi: '10.0000/medsight.catalog.stomach',
        pmid: '30000041',
      },
    });
    const adminToken = await makeAdmin(app, identity, token, userId);
    const before = await app.inject({
      method: 'GET',
      url: '/sigi/pool/review-queue',
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(before.json().records.every((item: { status: string }) => item.status === 'inceleme_bekliyor')).toBe(true);
    expect(before.json().records.some((item: { id: string }) => item.id === created.json().id)).toBe(true);
    await app.inject({
      method: 'POST',
      url: '/sigi/pool/review',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: {
        schema_version: 1,
        recordId: created.json().id,
        decision: 'onayli',
        reason: 'Kaynak uygun',
      },
    });
    const after = await app.inject({
      method: 'GET',
      url: '/sigi/pool/review-queue',
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(after.json().records.some((item: { id: string }) => item.id === created.json().id)).toBe(false);
  });

  it('oturumsuz havuz listesi reddedilir', async () => {
    const { app } = await setup();
    const mine = await app.inject({ method: 'GET', url: '/sigi/pool/mine' });
    expect(mine.statusCode).toBe(401);
  });

  it('geçersiz sohbet adayı şeması 400 döner', async () => {
    const { app, token } = await setup();
    const invalid = await app.inject({
      method: 'POST',
      url: '/sigi/pool/from-chat',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, title: '', text: 'x', sourceUrl: 'not-a-url', license: 'cc-by' },
    });
    expect(invalid.statusCode).toBe(400);
  });

  it('reddedilen kayıt yanıtta kullanılmaz', async () => {
    const { app, token, identity, userId } = await setup();
    const created = await app.inject({
      method: 'POST',
      url: '/sigi/pool/from-chat',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: 1,
        title: 'Pankreas',
        text: 'Pankreas hem iç hem dış salgı yapar.',
        sourceUrl: 'https://example.edu/pancreas',
        license: 'cc-by',
        doi: '10.0000/medsight.catalog.pancreas',
        pmid: '30000030',
      },
    });
    const adminToken = await makeAdmin(app, identity, token, userId);
    await app.inject({
      method: 'POST',
      url: '/sigi/pool/review',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { schema_version: 1, recordId: created.json().id, decision: 'reddedildi', reason: 'Kaynak yetersiz' },
    });
    const answer = await app.inject({
      method: 'POST',
      url: '/sigi/chat',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, message: 'Pankreas ne yapar?' },
    });
    expect(JSON.stringify(answer.json())).not.toContain('Pankreas hem iç hem dış salgı yapar.');
  });
});
