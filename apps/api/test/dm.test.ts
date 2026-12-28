import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.ts';
import { createMemoryStore } from '../src/identity/memory-store.ts';
import { createIdentityService } from '../src/identity/service.ts';
import { createMockSmsAdapter } from '../src/identity/sms.ts';
import { createDmService } from '../src/dm/service.ts';
import { createFeedService } from '../src/feed/service.ts';
import { createMemoryAuditLog } from '../src/privacy/audit.ts';
import { createCostService } from '../src/privacy/cost-service.ts';
import { createMockFaceAdapter } from '../src/privacy/faces.ts';
import { createMockOcrAdapter } from '../src/privacy/ocr.ts';
import { createUploadStore } from '../src/privacy/uploads.ts';

const device = 'device-dm-001';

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

describe('Faz 22 özel mesajlaşma A', () => {
  const apps: Array<Awaited<ReturnType<typeof buildApp>>> = [];

  afterEach(async () => {
    await Promise.all(apps.splice(0).map((app) => app.close()));
  });

  async function setup() {
    const identity = createIdentityService(createMemoryStore(), createMockSmsAdapter());
    const audit = createMemoryAuditLog();
    const feed = createFeedService({
      identity,
      uploads: createUploadStore(),
      ocr: createMockOcrAdapter(),
      faces: createMockFaceAdapter(),
      cost: createCostService({ appEnv: 'development', paidFeaturesEnabled: false, capUsd: 5 }),
      audit,
    });
    const dm = createDmService({
      identity,
      feed,
      audit,
      encryptionSecret: 'test-auth-secret-key',
      mediaEnabled: false,
    });
    const app = await buildApp({
      pingDatabase: async () => true,
      pingRedis: async () => true,
      identity,
      feed,
      dm,
      audit,
      authSecret: 'test-auth-secret-key',
    });
    apps.push(app);
    const registered = await app.inject({ method: 'POST', url: '/auth/register/email', payload: registerBody() });
    return {
      app,
      identity,
      dm,
      token: registered.json().tokens.accessToken as string,
      userId: registered.json().profile.id as string,
    };
  }

  async function secondUser(app: Awaited<ReturnType<typeof buildApp>>) {
    const registered = await app.inject({
      method: 'POST',
      url: '/auth/register/email',
      payload: registerBody({
        email: 'mert@example.com',
        username: 'mert_med',
        displayName: 'Mert Kaya',
        deviceId: 'device-dm-002',
      }),
    });
    return {
      token: registered.json().tokens.accessToken as string,
      userId: registered.json().profile.id as string,
    };
  }

  it('istek kabul edilmeden sohbet açılmaz, kabulden sonra metin gider', async () => {
    const { app, token, dm } = await setup();
    const other = await secondUser(app);
    const opened = await app.inject({
      method: 'POST',
      url: '/dm/open',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, username: 'mert_med', text: 'Notunu paylaşabilir misin?' },
    });
    expect(opened.statusCode).toBe(201);
    expect(opened.json().status).toBe('request');
    const threadId = opened.json().threadId as string;
    const blocked = await app.inject({
      method: 'POST',
      url: `/dm/threads/${threadId}/messages`,
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, text: 'İkinci mesaj' },
    });
    expect(blocked.statusCode).toBe(403);
    const inbox = await app.inject({
      method: 'GET',
      url: '/dm/requests',
      headers: { authorization: `Bearer ${other.token}` },
    });
    expect(inbox.json().requests).toHaveLength(1);
    const accepted = await app.inject({
      method: 'POST',
      url: `/dm/threads/${threadId}/accept`,
      headers: { authorization: `Bearer ${other.token}` },
    });
    expect(accepted.statusCode).toBe(200);
    const sent = await app.inject({
      method: 'POST',
      url: `/dm/threads/${threadId}/messages`,
      headers: { authorization: `Bearer ${other.token}` },
      payload: { schema_version: 1, text: 'Tabii, hemen gönderiyorum.' },
    });
    expect(sent.statusCode).toBe(201);
    expect((await dm.storedCiphertexts()).some((cipher) => cipher.includes('Notunu'))).toBe(false);
  });

  it('karşılıklı takipte sohbet doğrudan açılır', async () => {
    const { app, token, userId } = await setup();
    const other = await secondUser(app);
    await app.inject({
      method: 'POST',
      url: '/feed/follow',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, userId: other.userId },
    });
    await app.inject({
      method: 'POST',
      url: '/feed/follow',
      headers: { authorization: `Bearer ${other.token}` },
      payload: { schema_version: 1, userId },
    });
    const opened = await app.inject({
      method: 'POST',
      url: '/dm/open',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, username: 'mert_med', text: 'Merhaba' },
    });
    expect(opened.json().status).toBe('open');
  });

  it('18 yaş onayı yoksa mesajlaşma kapalıdır', async () => {
    const { app, identity, userId, token } = await setup();
    const user = identity.store.getUserById(userId);
    if (!user) throw new Error('kullanıcı yok');
    identity.store.updateUser({ ...user, adultConfirmed: false });
    const access = await app.inject({
      method: 'GET',
      url: '/dm/access',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(access.json().allowed).toBe(false);
    const inbox = await app.inject({
      method: 'GET',
      url: '/dm/inbox',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(inbox.statusCode).toBe(403);
  });

  it('engellenen kullanıcı mesaj atamaz', async () => {
    const { app, token, userId } = await setup();
    const other = await secondUser(app);
    await app.inject({
      method: 'POST',
      url: '/feed/follow',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, userId: other.userId },
    });
    await app.inject({
      method: 'POST',
      url: '/feed/follow',
      headers: { authorization: `Bearer ${other.token}` },
      payload: { schema_version: 1, userId },
    });
    const opened = await app.inject({
      method: 'POST',
      url: '/dm/open',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, username: 'mert_med', text: 'Merhaba' },
    });
    await app.inject({
      method: 'POST',
      url: '/dm/block',
      headers: { authorization: `Bearer ${other.token}` },
      payload: { schema_version: 1, userId },
    });
    const denied = await app.inject({
      method: 'POST',
      url: `/dm/threads/${opened.json().threadId}/messages`,
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, text: 'Tekrar yazıyorum' },
    });
    expect(denied.statusCode).toBe(403);
    expect(denied.json().error).toBe('Mesaj şu anda gönderilemedi. Lütfen daha sonra tekrar deneyin.');
    expect(String(denied.json().error)).not.toMatch(/engel/i);
  });

  it('engel sohbeti listeden gizler, kalkınca eski mesajlarla döner', async () => {
    const { app, token, userId } = await setup();
    const other = await secondUser(app);
    await app.inject({
      method: 'POST',
      url: '/feed/follow',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, userId: other.userId },
    });
    await app.inject({
      method: 'POST',
      url: '/feed/follow',
      headers: { authorization: `Bearer ${other.token}` },
      payload: { schema_version: 1, userId },
    });
    const opened = await app.inject({
      method: 'POST',
      url: '/dm/open',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, username: 'mert_med', text: 'Eski mesaj duruyor' },
    });
    const threadId = opened.json().threadId as string;
    await app.inject({
      method: 'POST',
      url: '/dm/block',
      headers: { authorization: `Bearer ${other.token}` },
      payload: { schema_version: 1, userId },
    });
    const blockerInbox = await app.inject({
      method: 'GET',
      url: '/dm/inbox',
      headers: { authorization: `Bearer ${other.token}` },
    });
    expect(blockerInbox.json().threads).toHaveLength(0);
    const blockedList = await app.inject({
      method: 'GET',
      url: '/dm/blocks',
      headers: { authorization: `Bearer ${other.token}` },
    });
    expect(blockedList.json().blocked).toHaveLength(1);
    expect(blockedList.json().blocked[0].id).toBe(userId);
    const hiddenThread = await app.inject({
      method: 'GET',
      url: `/dm/threads/${threadId}`,
      headers: { authorization: `Bearer ${other.token}` },
    });
    expect(hiddenThread.statusCode).toBe(404);
    const blockedInbox = await app.inject({
      method: 'GET',
      url: '/dm/inbox',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(blockedInbox.json().threads).toHaveLength(1);
    const unblocked = await app.inject({
      method: 'POST',
      url: '/dm/unblock',
      headers: { authorization: `Bearer ${other.token}` },
      payload: { schema_version: 1, userId },
    });
    expect(unblocked.statusCode).toBe(200);
    const restored = await app.inject({
      method: 'GET',
      url: '/dm/inbox',
      headers: { authorization: `Bearer ${other.token}` },
    });
    expect(restored.json().threads).toHaveLength(1);
    const thread = await app.inject({
      method: 'GET',
      url: `/dm/threads/${threadId}`,
      headers: { authorization: `Bearer ${other.token}` },
    });
    expect(thread.statusCode).toBe(200);
    expect(thread.json().messages.some((item: { text: string }) => item.text === 'Eski mesaj duruyor')).toBe(true);
    const sent = await app.inject({
      method: 'POST',
      url: `/dm/threads/${threadId}/messages`,
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, text: 'Engel kalktı' },
    });
    expect(sent.statusCode).toBe(201);
  });

  it('hız sınırı aşımını keser ve medyayı reddeder', async () => {
    const { app, token, userId } = await setup();
    const other = await secondUser(app);
    await app.inject({
      method: 'POST',
      url: '/feed/follow',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, userId: other.userId },
    });
    await app.inject({
      method: 'POST',
      url: '/feed/follow',
      headers: { authorization: `Bearer ${other.token}` },
      payload: { schema_version: 1, userId },
    });
    const opened = await app.inject({
      method: 'POST',
      url: '/dm/open',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, username: 'mert_med', text: 'ilk' },
    });
    const threadId = opened.json().threadId as string;
    let limited = 201;
    for (let i = 0; i < 25; i += 1) {
      const sent = await app.inject({
        method: 'POST',
        url: `/dm/threads/${threadId}/messages`,
        headers: { authorization: `Bearer ${token}` },
        payload: { schema_version: 1, text: `mesaj ${i}` },
      });
      limited = sent.statusCode;
      if (limited === 429) break;
    }
    expect(limited).toBe(429);
    const media = await app.inject({
      method: 'POST',
      url: '/dm/media',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1 },
    });
    expect(media.statusCode).toBe(403);
  });

  it('kısıtlanan kişinin mesajı istek klasöründe kalır', async () => {
    const { app, token, userId } = await setup();
    const other = await secondUser(app);
    await app.inject({
      method: 'POST',
      url: '/feed/follow',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, userId: other.userId },
    });
    await app.inject({
      method: 'POST',
      url: '/feed/follow',
      headers: { authorization: `Bearer ${other.token}` },
      payload: { schema_version: 1, userId },
    });
    const opened = await app.inject({
      method: 'POST',
      url: '/dm/open',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, username: 'mert_med', text: 'Merhaba' },
    });
    const threadId = opened.json().threadId as string;
    await app.inject({
      method: 'POST',
      url: '/dm/restrict',
      headers: { authorization: `Bearer ${other.token}` },
      payload: { schema_version: 1, userId },
    });
    const followUp = await app.inject({
      method: 'POST',
      url: `/dm/threads/${threadId}/messages`,
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, text: 'Kısıt sonrası not' },
    });
    expect(followUp.statusCode).toBe(201);
    const inbox = await app.inject({
      method: 'GET',
      url: '/dm/inbox',
      headers: { authorization: `Bearer ${other.token}` },
    });
    expect(inbox.json().threads).toHaveLength(0);
    const requests = await app.inject({
      method: 'GET',
      url: '/dm/requests',
      headers: { authorization: `Bearer ${other.token}` },
    });
    expect(requests.json().requests).toHaveLength(1);
    expect(requests.json().restricted).toHaveLength(1);
  });

  it('yeni hesap kısa sürede çok kişiye istek atamaz', async () => {
    const { app, token } = await setup();
    for (let i = 0; i < 4; i += 1) {
      await app.inject({
        method: 'POST',
        url: '/auth/register/email',
        payload: registerBody({
          email: `peer${i}@example.com`,
          username: `peer_med_${i}`,
          displayName: `Akran ${i}`,
          deviceId: `device-dm-peer-${i}`,
        }),
      });
      const opened = await app.inject({
        method: 'POST',
        url: '/dm/open',
        headers: { authorization: `Bearer ${token}` },
        payload: { schema_version: 1, username: `peer_med_${i}`, text: 'Merhaba' },
      });
      if (i < 3) expect(opened.statusCode).toBe(201);
      else expect(opened.statusCode).toBe(429);
    }
  });

  it('şikâyet kuyruğa düşer, silme yalnızca kendi tarafını etkiler', async () => {
    const { app, token, dm } = await setup();
    const other = await secondUser(app);
    const opened = await app.inject({
      method: 'POST',
      url: '/dm/open',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, username: 'mert_med', text: 'Merhaba' },
    });
    const threadId = opened.json().threadId as string;
    await app.inject({
      method: 'POST',
      url: `/dm/threads/${threadId}/accept`,
      headers: { authorization: `Bearer ${other.token}` },
    });
    const reported = await app.inject({
      method: 'POST',
      url: '/dm/report',
      headers: { authorization: `Bearer ${other.token}` },
      payload: { schema_version: 1, threadId, reason: 'harassment' },
    });
    expect(reported.statusCode).toBe(200);
    expect((await dm.listReports()).length).toBeGreaterThan(0);
    const messageId = opened.json().message.id as string;
    await app.inject({
      method: 'DELETE',
      url: `/dm/messages/${messageId}`,
      headers: { authorization: `Bearer ${token}` },
    });
    const mine = await app.inject({
      method: 'GET',
      url: `/dm/threads/${threadId}`,
      headers: { authorization: `Bearer ${token}` },
    });
    const theirs = await app.inject({
      method: 'GET',
      url: `/dm/threads/${threadId}`,
      headers: { authorization: `Bearer ${other.token}` },
    });
    expect(mine.json().messages).toHaveLength(0);
    expect(theirs.json().messages.length).toBeGreaterThan(0);
  });
});
