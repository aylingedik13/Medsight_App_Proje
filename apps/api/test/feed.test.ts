import { afterEach, describe, expect, it } from 'vitest';
import { STORY_TTL_MS } from '@medsight/shared';
import { buildApp } from '../src/app.ts';
import { createMemoryStore } from '../src/identity/memory-store.ts';
import { createIdentityService } from '../src/identity/service.ts';
import { createMockSmsAdapter } from '../src/identity/sms.ts';
import { totpCode } from '../src/identity/crypto.ts';
import { createMemoryAuditLog } from '../src/privacy/audit.ts';
import { createCostService } from '../src/privacy/cost-service.ts';
import { createMockFaceAdapter } from '../src/privacy/faces.ts';
import { createMockOcrAdapter } from '../src/privacy/ocr.ts';
import { createUploadStore } from '../src/privacy/uploads.ts';
import { createFeedService } from '../src/feed/service.ts';

const device = 'device-feed-001';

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

function jpegBase64(): string {
  const bytes = new Uint8Array(64);
  bytes[0] = 0xff;
  bytes[1] = 0xd8;
  bytes[2] = 0xff;
  bytes[3] = 0xc0;
  for (let i = 4; i < bytes.length; i += 1) {
    bytes[i] = i % 200;
  }
  return Buffer.from(bytes).toString('base64');
}

describe('Faz 14 sosyal akış', () => {
  const apps: Array<Awaited<ReturnType<typeof buildApp>>> = [];

  afterEach(async () => {
    await Promise.all(apps.splice(0).map((app) => app.close()));
  });

  async function setup(overrides: Parameters<typeof buildApp>[0] extends infer T ? Partial<T> : never = {}) {
    const identity = createIdentityService(createMemoryStore(), createMockSmsAdapter());
    const app = await buildApp({
      pingDatabase: async () => true,
      pingRedis: async () => true,
      identity,
      ...overrides,
    });
    apps.push(app);
    const registered = await app.inject({ method: 'POST', url: '/auth/register/email', payload: registerBody() });
    const token = registered.json().tokens.accessToken as string;
    const userId = registered.json().profile.id as string;
    return { app, token, userId, identity };
  }

  async function secondUser(app: Awaited<ReturnType<typeof buildApp>>) {
    const registered = await app.inject({
      method: 'POST',
      url: '/auth/register/email',
      payload: registerBody({
        email: 'mert@example.com',
        username: 'mert_med',
        displayName: 'Mert Kaya',
        deviceId: 'device-feed-002',
      }),
    });
    return {
      token: registered.json().tokens.accessToken as string,
      userId: registered.json().profile.id as string,
    };
  }

  async function publish(
    app: Awaited<ReturnType<typeof buildApp>>,
    token: string,
    overrides: Record<string, unknown> = {},
  ) {
    return app.inject({
      method: 'POST',
      url: '/feed/posts',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: 1,
        kind: 'article',
        title: 'Kalp döngüsü',
        text: 'Eğitim amaçlı özet.',
        license: 'cc-by',
        sourceUrl: 'https://example.edu/kalp',
        ...overrides,
      },
    });
  }

  it('akış oturum ister ve yayın ortamında örnek gönderi üretmez', async () => {
    const identity = createIdentityService(createMemoryStore(), createMockSmsAdapter());
    const production = await buildApp({
      pingDatabase: async () => true,
      pingRedis: async () => true,
      identity,
      appEnv: 'production',
    });
    apps.push(production);
    const anonymous = await production.inject({ method: 'GET', url: '/feed' });
    expect(anonymous.statusCode).toBe(401);
    const registered = await production.inject({
      method: 'POST',
      url: '/auth/register/email',
      payload: registerBody({ email: 'uretim@example.com', username: 'uretim_med' }),
    });
    const token = registered.json().tokens.accessToken as string;
    const listed = await production.inject({
      method: 'GET',
      url: '/feed',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(listed.statusCode).toBe(200);
    expect(listed.json().items.some((item: { author: { username: string } }) => item.author.username.startsWith('ornek_'))).toBe(
      false,
    );
    const stories = await production.inject({ method: 'GET', url: '/feed/stories' });
    expect(stories.statusCode).toBe(401);
  });

  it('geliştirmede örnek akış gönderileri oturumla görünür', async () => {
    const { app, token } = await setup();
    const listed = await app.inject({
      method: 'GET',
      url: '/feed',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(listed.statusCode).toBe(200);
    const names = listed.json().items.map((item: { author: { username: string } }) => item.author.username);
    expect(names).toContain('ornek_hemsire');
    expect(names).toContain('ornek_ogrenci');
  });

  it('temiz gönderi yayınlanır ve akışta görünür', async () => {
    const { app, token } = await setup();
    const created = await publish(app, token);
    expect(created.statusCode).toBe(201);
    const listed = await app.inject({
      method: 'GET',
      url: '/feed?chip=article',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(listed.statusCode).toBe(200);
    expect(listed.json().items.some((item: { title: string }) => item.title === 'Kalp döngüsü')).toBe(true);
  });

  it('kişisel veri içeren metin yayınlanamaz', async () => {
    const { app, token } = await setup();
    const created = await publish(app, token, { text: 'Hasta telefonu 05551234567' });
    expect(created.statusCode).toBe(422);
    const listed = await app.inject({
      method: 'GET',
      url: '/feed?chip=article',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(listed.json().items.some((item: { text: string }) => item.text.includes('05551234567'))).toBe(false);
  });

  it('düzenleme ile filtre atlatılamaz', async () => {
    const { app, token } = await setup();
    const created = await publish(app, token);
    const id = created.json().id as string;
    const edited = await app.inject({
      method: 'PATCH',
      url: `/feed/posts/${id}`,
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, text: 'TCKN 10000000146' },
    });
    expect(edited.statusCode).toBe(422);
    const listed = await app.inject({
      method: 'GET',
      url: '/feed?chip=article',
      headers: { authorization: `Bearer ${token}` },
    });
    const item = listed.json().items.find((row: { id: string }) => row.id === id);
    expect(item.text).toBe('Eğitim amaçlı özet.');
  });

  it('çift beğeni tek sayılır', async () => {
    const { app, token } = await setup();
    const created = await publish(app, token);
    const id = created.json().id as string;
    const first = await app.inject({
      method: 'POST',
      url: `/feed/posts/${id}/like`,
      headers: { authorization: `Bearer ${token}` },
    });
    const second = await app.inject({
      method: 'POST',
      url: `/feed/posts/${id}/like`,
      headers: { authorization: `Bearer ${token}` },
    });
    expect(first.json().likeCount).toBe(1);
    expect(second.json().likeCount).toBe(1);
    expect(second.json().added).toBe(false);
  });

  it('yorum da PII kapısından geçer', async () => {
    const { app, token } = await setup();
    const created = await publish(app, token);
    const id = created.json().id as string;
    const comment = await app.inject({
      method: 'POST',
      url: `/feed/posts/${id}/comments`,
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, text: 'Ara 05551234567' },
    });
    expect(comment.statusCode).toBe(422);
  });

  it('engellenen kullanıcının gönderisi, ilanı ve yorumu gizlenir', async () => {
    const { app, token } = await setup();
    const other = await secondUser(app);
    const created = await publish(app, other.token, { title: 'Mert notu' });
    const postId = created.json().id as string;
    await app.inject({
      method: 'POST',
      url: `/feed/posts/${postId}/comments`,
      headers: { authorization: `Bearer ${other.token}` },
      payload: { schema_version: 1, text: 'Eğitim yorumu' },
    });
    await app.inject({
      method: 'POST',
      url: '/feed/listings',
      headers: { authorization: `Bearer ${other.token}` },
      payload: {
        schema_version: 1,
        title: 'Stetoskop',
        text: 'Eğitim amaçlı ilan',
        condition: 'like_new',
        safetyAcknowledged: true,
      },
    });
    await app.inject({
      method: 'POST',
      url: '/feed/blocks',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, userId: other.userId },
    });
    const feed = await app.inject({
      method: 'GET',
      url: '/feed?chip=article',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(feed.json().items.some((item: { id: string }) => item.id === postId)).toBe(false);
    const comments = await app.inject({
      method: 'GET',
      url: `/feed/posts/${postId}/comments`,
      headers: { authorization: `Bearer ${token}` },
    });
    expect(comments.json().comments).toHaveLength(0);
    const listings = await app.inject({
      method: 'GET',
      url: '/feed/listings',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(listings.json().listings).toHaveLength(0);
  });

  it('aynı kişi aynı içeriği tekrar şikâyet edemez', async () => {
    const { app, token } = await setup();
    const created = await publish(app, token);
    const id = created.json().id as string;
    const payload = {
      schema_version: 1,
      targetType: 'post',
      targetId: id,
      category: 'spam_fraud',
    };
    const first = await app.inject({
      method: 'POST',
      url: '/feed/reports',
      headers: { authorization: `Bearer ${token}` },
      payload,
    });
    const second = await app.inject({
      method: 'POST',
      url: '/feed/reports',
      headers: { authorization: `Bearer ${token}` },
      payload,
    });
    expect(first.statusCode).toBe(201);
    expect(second.statusCode).toBe(409);
  });

  it('engellenen kullanıcı mesaj yoluyla ulaşamaz', async () => {
    const { app, token, userId } = await setup();
    const other = await secondUser(app);
    await app.inject({
      method: 'POST',
      url: '/feed/blocks',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, userId: other.userId },
    });
    const message = await app.inject({
      method: 'POST',
      url: '/feed/messages',
      headers: { authorization: `Bearer ${other.token}` },
      payload: { schema_version: 1, toUserId: userId, text: 'Merhaba' },
    });
    expect(message.statusCode).toBe(403);
  });

  it('vaka görseli rıza ve tarama olmadan yayınlanmaz', async () => {
    const { app, token } = await setup();
    const uploaded = await app.inject({
      method: 'POST',
      url: '/uploads',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: 1,
        filename: 'vaka.jpg',
        mime: 'image/jpeg',
        contentBase64: jpegBase64(),
      },
    });
    const denied = await publish(app, token, {
      kind: 'case',
      title: 'Vaka görseli',
      uploadId: uploaded.json().uploadId,
      consent: false,
    });
    expect(denied.statusCode).toBe(422);
  });

  it('yüz içeren görsel akışa çıkmaz', async () => {
    const { app, token } = await setup({ faces: createMockFaceAdapter({ faces: 1 }) });
    const uploaded = await app.inject({
      method: 'POST',
      url: '/uploads',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: 1,
        filename: 'yuz.jpg',
        mime: 'image/jpeg',
        contentBase64: jpegBase64(),
      },
    });
    const created = await publish(app, token, {
      kind: 'animation',
      uploadId: uploaded.json().uploadId,
    });
    expect(created.statusCode).toBe(422);
  });

  it('hikâye 24 saat sonra listeden düşer', async () => {
    let clock = 1_000_000;
    const identity = createIdentityService(createMemoryStore(), createMockSmsAdapter(), () => clock);
    const uploads = createUploadStore(() => clock);
    const audit = createMemoryAuditLog(() => clock);
    const feed = createFeedService({
      identity,
      uploads,
      ocr: createMockOcrAdapter(),
      faces: createMockFaceAdapter(),
      cost: createCostService({ appEnv: 'development', paidFeaturesEnabled: false, capUsd: 5 }),
      audit,
      now: () => clock,
      seedDemo: false,
    });
    const app = await buildApp({
      pingDatabase: async () => true,
      pingRedis: async () => true,
      identity,
      feed,
    });
    apps.push(app);
    const registered = await app.inject({ method: 'POST', url: '/auth/register/email', payload: registerBody() });
    const token = registered.json().tokens.accessToken as string;
    const created = await app.inject({
      method: 'POST',
      url: '/feed/stories',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, text: 'Bugünkü ders notu' },
    });
    expect(created.statusCode).toBe(201);
    clock += STORY_TTL_MS;
    const refreshed = await app.inject({
      method: 'POST',
      url: '/auth/login/email',
      payload: { email: 'ayse@example.com', password: 'GucluParola1', deviceId: device },
    });
    const nextToken = refreshed.json().tokens.accessToken as string;
    const listed = await app.inject({
      method: 'GET',
      url: '/feed/stories',
      headers: { authorization: `Bearer ${nextToken}` },
    });
    expect(listed.statusCode).toBe(200);
    expect(listed.json().stories).toHaveLength(0);
  });

  it('akademik rozet yalnızca 2FA yöneticinin elle onayından gelir', async () => {
    const { app, token, userId, identity } = await setup();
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
    const adminToken = login.json().tokens.accessToken as string;
    const granted = await app.inject({
      method: 'POST',
      url: '/feed/academic',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { schema_version: 1, userId, approved: true },
    });
    expect(granted.statusCode).toBe(200);
    const created = await publish(app, adminToken);
    expect(created.json().author.academicApproved).toBe(true);
    const unverified = await app.inject({
      method: 'GET',
      url: '/me',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(unverified.statusCode).toBe(401);
    const approved = await app.inject({
      method: 'GET',
      url: '/me',
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(approved.statusCode).toBe(200);
    expect(approved.json().academicApproved).toBe(true);
  });

  it('doğrulanmamış hesapta akademik onay kapalıdır', async () => {
    const { app, token } = await setup();
    const me = await app.inject({
      method: 'GET',
      url: '/me',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(me.statusCode).toBe(200);
    expect(me.json().academicApproved).toBe(false);
    const anonymous = await app.inject({ method: 'GET', url: '/me' });
    expect(anonymous.statusCode).toBe(401);
  });

  it('PII şikâyeti içeriği incelemeye kadar gizler', async () => {
    const { app, token } = await setup();
    const created = await publish(app, token);
    const id = created.json().id as string;
    await app.inject({
      method: 'POST',
      url: '/feed/reports',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, targetType: 'post', targetId: id, category: 'pii' },
    });
    const other = await secondUser(app);
    const listed = await app.inject({
      method: 'GET',
      url: '/feed?chip=article',
      headers: { authorization: `Bearer ${other.token}` },
    });
    expect(listed.statusCode).toBe(200);
    expect(listed.json().items.some((item: { id: string }) => item.id === id)).toBe(false);
  });
});

describe('Faz 15 içerik paylaşımı ve moderasyon', () => {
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
    return {
      app,
      token: registered.json().tokens.accessToken as string,
      userId: registered.json().profile.id as string,
      identity,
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
        deviceId: 'device-feed-002',
      }),
    });
    return {
      token: registered.json().tokens.accessToken as string,
      userId: registered.json().profile.id as string,
    };
  }

  it('ilan standart durum etiketi ve güvenlik onayı ister', async () => {
    const { app, token } = await setup();
    const missing = await app.inject({
      method: 'POST',
      url: '/feed/listings',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, title: 'Kitap', text: 'Anatomi atlası' },
    });
    expect(missing.statusCode).toBe(400);
    const freeText = await app.inject({
      method: 'POST',
      url: '/feed/listings',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: 1,
        title: 'Kitap',
        text: 'Anatomi atlası',
        condition: 'az kullanılmış',
        safetyAcknowledged: true,
      },
    });
    expect(freeText.statusCode).toBe(400);
    const created = await app.inject({
      method: 'POST',
      url: '/feed/listings',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: 1,
        title: 'Kitap',
        text: 'Anatomi atlası',
        condition: 'lightly_used',
        defectNote: 'Kapakta küçük çizik',
        safetyAcknowledged: true,
      },
    });
    expect(created.statusCode).toBe(201);
    expect(created.json().condition).toBe('lightly_used');
    expect(created.json().safetyChecklist).toEqual(['no_card_iban', 'no_prepayment', 'public_meetup']);
  });

  it('ilan notundaki kişisel veri yayını keser', async () => {
    const { app, token } = await setup();
    const created = await app.inject({
      method: 'POST',
      url: '/feed/listings',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: 1,
        title: 'Kitap',
        text: 'Eğitim amaçlı ilan',
        condition: 'worn',
        defectNote: 'Ara 05551234567',
        safetyAcknowledged: true,
      },
    });
    expect(created.statusCode).toBe(422);
  });

  it('ilan mesajı güvenlik onayı olmadan gitmez', async () => {
    const { app, token } = await setup();
    const other = await secondUser(app);
    const listing = await app.inject({
      method: 'POST',
      url: '/feed/listings',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: 1,
        title: 'Stetoskop',
        text: 'Eğitim amaçlı ilan',
        condition: 'unused',
        safetyAcknowledged: true,
      },
    });
    const denied = await app.inject({
      method: 'POST',
      url: '/feed/messages',
      headers: { authorization: `Bearer ${other.token}` },
      payload: {
        schema_version: 1,
        toUserId: (await app.inject({
          method: 'POST',
          url: '/auth/login/email',
          payload: { email: 'ayse@example.com', password: 'GucluParola1', deviceId: device },
        })).json().profile.id,
        text: 'İlan duruyor mu?',
        listingId: listing.json().id,
      },
    });
    expect(denied.statusCode).toBe(400);
    const sellerId = listing.json().author.id as string;
    const sent = await app.inject({
      method: 'POST',
      url: '/feed/messages',
      headers: { authorization: `Bearer ${other.token}` },
      payload: {
        schema_version: 1,
        toUserId: sellerId,
        text: 'İlan duruyor mu?',
        listingId: listing.json().id,
        safetyAcknowledged: true,
      },
    });
    expect(sent.statusCode).toBe(201);
    expect(sent.json().safetyChecklist).toEqual(['no_card_iban', 'no_prepayment', 'public_meetup']);
  });

  it('profil şikâyeti içeriği gizler ve uyarı kayda geçer', async () => {
    const { app, token, userId, identity } = await setup();
    const other = await secondUser(app);
    const listing = await app.inject({
      method: 'POST',
      url: '/feed/listings',
      headers: { authorization: `Bearer ${other.token}` },
      payload: {
        schema_version: 1,
        title: 'Stetoskop',
        text: 'Eğitim amaçlı ilan',
        condition: 'like_new',
        safetyAcknowledged: true,
      },
    });
    const reported = await app.inject({
      method: 'POST',
      url: '/feed/reports',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, targetType: 'profile', targetId: other.userId, category: 'pii' },
    });
    expect(reported.statusCode).toBe(201);
    const listings = await app.inject({
      method: 'GET',
      url: '/feed/listings',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(listings.json().listings.some((item: { id: string }) => item.id === listing.json().id)).toBe(false);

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
    const adminToken = login.json().tokens.accessToken as string;
    const queue = await app.inject({
      method: 'GET',
      url: '/feed/moderation',
      headers: { authorization: `Bearer ${adminToken}` },
    });
    const item = queue.json().items[0] as { id: string };
    const warned = await app.inject({
      method: 'POST',
      url: `/feed/moderation/${item.id}/decide`,
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { schema_version: 1, decision: 'warn' },
    });
    expect(warned.statusCode).toBe(200);
    expect(warned.json().recorded).toBe(true);
    expect(warned.json().warningCount).toBe(1);
    expect(queue.json().log.some((row: { action: string }) => row.action === 'feed_report')).toBe(true);
  });
});
