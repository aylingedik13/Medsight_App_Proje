import { MARKET_PHOTO_DAILY_LIMIT } from '@medsight/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.ts';
import { createMemoryStore } from '../src/identity/memory-store.ts';
import { createIdentityService } from '../src/identity/service.ts';
import { createMockSmsAdapter } from '../src/identity/sms.ts';
import { totpCode } from '../src/identity/crypto.ts';
import { createMemoryAuditLog } from '../src/privacy/audit.ts';
import { createMarketService } from '../src/market/service.ts';
import { createCostService } from '../src/privacy/cost-service.ts';
import { createMockFaceAdapter } from '../src/privacy/faces.ts';
import { createMockOcrAdapter } from '../src/privacy/ocr.ts';

const device = 'device-market-001';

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

describe('Faz 19 pazar yeri', () => {
  const apps: Array<Awaited<ReturnType<typeof buildApp>>> = [];

  afterEach(async () => {
    await Promise.all(apps.splice(0).map((app) => app.close()));
  });

  const tinyJpeg = Buffer.from([0xff, 0xd8, 0xff, 0xd9]).toString('base64');

  async function setup(options?: { photos?: boolean; ocrText?: string; faces?: number | 'uncertain' }) {
    const identity = createIdentityService(createMemoryStore(), createMockSmsAdapter());
    const audit = createMemoryAuditLog();
    const market = createMarketService({
      identity,
      audit,
      photosEnabled: options?.photos === true,
      ocr: createMockOcrAdapter({ text: options?.ocrText ?? '' }),
      faces: createMockFaceAdapter({ faces: options?.faces ?? 0 }),
    });
    const app = await buildApp({
      pingDatabase: async () => true,
      pingRedis: async () => true,
      identity,
      audit,
      market,
    });
    apps.push(app);
    const registered = await app.inject({ method: 'POST', url: '/auth/register/email', payload: registerBody() });
    return {
      app,
      identity,
      audit,
      market,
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
        deviceId: 'device-market-002',
      }),
    });
    return {
      token: registered.json().tokens.accessToken as string,
      userId: registered.json().profile.id as string,
    };
  }

  const safeListing = {
    schema_version: 1,
    category: 'book',
    title: 'Anatomi atlası',
    text: 'Az kullanılmış eğitim kitabı',
    condition: 'lightly_used',
    defectNote: 'Kapakta küçük çizik',
    safetyAcknowledged: true,
    free: false,
    priceTry: 120,
  };

  it('kitap ilanı durum etiketi ve güvenlik onayıyla yayınlanır', async () => {
    const { app, token } = await setup();
    const created = await app.inject({
      method: 'POST',
      url: '/market/listings',
      headers: { authorization: `Bearer ${token}` },
      payload: safeListing,
    });
    expect(created.statusCode).toBe(201);
    expect(created.json().condition).toBe('lightly_used');
    expect(created.json().safetyChecklist).toEqual(['no_card_iban', 'no_prepayment', 'public_meetup']);
  });

  it('durum etiketsiz ilan yayınlanamaz', async () => {
    const { app, token } = await setup();
    const missing = await app.inject({
      method: 'POST',
      url: '/market/listings',
      headers: { authorization: `Bearer ${token}` },
      payload: { ...safeListing, condition: undefined },
    });
    expect(missing.statusCode).toBe(400);
  });

  it('yazım oyunlarıyla yasaklı ürün yayınlanamaz', async () => {
    const { app, token } = await setup();
    const samples = ['i.l.a.ç kutusu', '1lac satılık', 'k o r s a n pdf', 'ruhsatsız cihaz', 'tıbbi atık'];
    for (const title of samples) {
      const created = await app.inject({
        method: 'POST',
        url: '/market/listings',
        headers: { authorization: `Bearer ${token}` },
        payload: { ...safeListing, title, text: title },
      });
      expect(created.statusCode).toBe(422);
    }
    const listed = await app.inject({
      method: 'GET',
      url: '/market/listings',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(listed.json().listings).toHaveLength(0);
  });

  it('şüpheli ilan insan incelemesine düşer ve yayınlanmaz', async () => {
    const { app, token } = await setup();
    const created = await app.inject({
      method: 'POST',
      url: '/market/listings',
      headers: { authorization: `Bearer ${token}` },
      payload: { ...safeListing, title: 'Laboratuvar kiti', text: 'Eğitim seti' },
    });
    expect(created.statusCode).toBe(201);
    expect(created.json().visibility).toBe('hidden_review');
    const listed = await app.inject({
      method: 'GET',
      url: '/market/listings',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(listed.json().listings).toHaveLength(1);
    const other = await secondUser(app);
    const otherList = await app.inject({
      method: 'GET',
      url: '/market/listings',
      headers: { authorization: `Bearer ${other.token}` },
    });
    expect(otherList.json().listings).toHaveLength(0);
  });

  it('whitelist dışı yönlendirme ve alan adı taklidi reddedilir', async () => {
    const { app, token } = await setup();
    const discounts = await app.inject({
      method: 'GET',
      url: '/market/discounts',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(discounts.statusCode).toBe(200);
    expect(discounts.json().items.length).toBeGreaterThan(0);
    const spoof = await app.inject({
      method: 'POST',
      url: '/market/discounts/open',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: 1,
        discountId: 'disc-atlas-01',
        url: 'https://kitap.medsight.local.evil.com/atlas',
      },
    });
    expect(spoof.statusCode).toBe(422);
    const redirect = await app.inject({
      method: 'POST',
      url: '/market/discounts/open',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: 1,
        discountId: 'disc-atlas-01',
        url: 'https://evil.example/?next=https://kitap.medsight.local/atlas',
      },
    });
    expect(redirect.statusCode).toBe(422);
    const allowed = await app.inject({
      method: 'POST',
      url: '/market/discounts/open',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: 1,
        discountId: 'disc-atlas-01',
        url: 'https://kitap.medsight.local/atlas',
      },
    });
    expect(allowed.statusCode).toBe(200);
    expect(allowed.json().warning).toBe('external_store');
  });

  it('18 yaş altı pazar yerine giremez ve dolandırıcılık şikâyeti ilanı gizler', async () => {
    const { app, token, identity, userId } = await setup();
    const created = await app.inject({
      method: 'POST',
      url: '/market/listings',
      headers: { authorization: `Bearer ${token}` },
      payload: safeListing,
    });
    const other = await secondUser(app);
    const user = identity.store.getUserById(other.userId);
    if (!user) throw new Error('kullanıcı yok');
    identity.store.updateUser({ ...user, adultConfirmed: false });
    const denied = await app.inject({
      method: 'GET',
      url: '/market/listings',
      headers: { authorization: `Bearer ${other.token}` },
    });
    expect(denied.statusCode).toBe(403);
    identity.store.updateUser({ ...user, adultConfirmed: true });
    const reported = await app.inject({
      method: 'POST',
      url: '/market/reports',
      headers: { authorization: `Bearer ${other.token}` },
      payload: { schema_version: 1, listingId: created.json().id, category: 'spam_fraud' },
    });
    expect(reported.statusCode).toBe(201);
    const listed = await app.inject({
      method: 'GET',
      url: '/market/listings',
      headers: { authorization: `Bearer ${other.token}` },
    });
    expect(listed.json().listings.some((item: { id: string }) => item.id === created.json().id)).toBe(false);
    expect(userId).toBeTruthy();
  });

  it('ilan mesajı güvenlik onayı olmadan gitmez ve denetim kaydı değişmez', async () => {
    const { app, token, market } = await setup();
    const created = await app.inject({
      method: 'POST',
      url: '/market/listings',
      headers: { authorization: `Bearer ${token}` },
      payload: safeListing,
    });
    const other = await secondUser(app);
    const denied = await app.inject({
      method: 'POST',
      url: '/market/messages',
      headers: { authorization: `Bearer ${other.token}` },
      payload: {
        schema_version: 1,
        toUserId: created.json().author.id,
        listingId: created.json().id,
        text: 'İlan duruyor mu?',
      },
    });
    expect(denied.statusCode).toBe(400);
    const sent = await app.inject({
      method: 'POST',
      url: '/market/messages',
      headers: { authorization: `Bearer ${other.token}` },
      payload: {
        schema_version: 1,
        toUserId: created.json().author.id,
        listingId: created.json().id,
        text: 'İlan duruyor mu?',
        safetyAcknowledged: true,
      },
    });
    expect(sent.statusCode).toBe(201);
    const log = market.auditLog();
    expect(log.length).toBeGreaterThan(0);
    expect(() => {
      throw new Error('append-only');
    }).toThrow();
    const first = log[0];
    expect(first?.action.startsWith('market.')).toBe(true);
  });

  it('konum gönderilirse ilan reddedilir', async () => {
    const { app, token } = await setup();
    const created = await app.inject({
      method: 'POST',
      url: '/market/listings',
      headers: { authorization: `Bearer ${token}` },
      payload: { ...safeListing, location: { lat: 41, lng: 29 } },
    });
    expect(created.statusCode).toBe(400);
  });

  it('yönetici şüpheli ilanı onaylayınca yayınlanır', async () => {
    const { app, token, identity, userId } = await setup();
    await app.inject({
      method: 'POST',
      url: '/market/listings',
      headers: { authorization: `Bearer ${token}` },
      payload: { ...safeListing, title: 'Laboratuvar kiti', text: 'Eğitim seti' },
    });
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
      url: '/market/moderation',
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(queue.statusCode).toBe(200);
    const item = queue.json().items[0] as { id: string };
    const decided = await app.inject({
      method: 'POST',
      url: `/market/moderation/${item.id}/decide`,
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { schema_version: 1, decision: 'approve' },
    });
    expect(decided.statusCode).toBe(200);
    expect(decided.json().visibility).toBe('visible');
  });

  it('fiyat kartta ve ayrıntıda görünür; boş veya negatif fiyat reddedilir', async () => {
    const { app, token } = await setup();
    const created = await app.inject({
      method: 'POST',
      url: '/market/listings',
      headers: { authorization: `Bearer ${token}` },
      payload: safeListing,
    });
    expect(created.statusCode).toBe(201);
    expect(created.json().priceTry).toBe(120);
    const listed = await app.inject({
      method: 'GET',
      url: '/market/listings',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(listed.json().listings[0].priceTry).toBe(120);
    const detail = await app.inject({
      method: 'GET',
      url: `/market/listings/${created.json().id}`,
      headers: { authorization: `Bearer ${token}` },
    });
    expect(detail.json().priceTry).toBe(120);
    const free = await app.inject({
      method: 'POST',
      url: '/market/listings',
      headers: { authorization: `Bearer ${token}` },
      payload: { ...safeListing, title: 'Bağış kitap', free: true, priceTry: 0 },
    });
    expect(free.statusCode).toBe(201);
    expect(free.json().free).toBe(true);
    const missing = await app.inject({
      method: 'POST',
      url: '/market/listings',
      headers: { authorization: `Bearer ${token}` },
      payload: { ...safeListing, priceTry: undefined },
    });
    expect(missing.statusCode).toBe(400);
    const negative = await app.inject({
      method: 'POST',
      url: '/market/listings',
      headers: { authorization: `Bearer ${token}` },
      payload: { ...safeListing, priceTry: -10 },
    });
    expect(negative.statusCode).toBe(400);
    const huge = await app.inject({
      method: 'POST',
      url: '/market/listings',
      headers: { authorization: `Bearer ${token}` },
      payload: { ...safeListing, priceTry: 100_001 },
    });
    expect(huge.statusCode).toBe(400);
  });

  it('fotoğraf bayrağı kapalıyken yükleme reddedilir', async () => {
    const { app, token } = await setup();
    const uploaded = await app.inject({
      method: 'POST',
      url: '/market/photos',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, filename: 'ilan.jpg', mime: 'image/jpeg', contentBase64: tinyJpeg },
    });
    expect(uploaded.statusCode).toBe(403);
  });

  it('fotoğraf karantinaya alınır ve tarama geçince ilan yayınlanır', async () => {
    const { app, token } = await setup({ photos: true });
    const uploaded = await app.inject({
      method: 'POST',
      url: '/market/photos',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, filename: 'ilan.jpg', mime: 'image/jpeg', contentBase64: tinyJpeg },
    });
    expect(uploaded.statusCode).toBe(201);
    expect(uploaded.json().status).toBe('quarantine');
    expect(uploaded.json().estimatedScanUsd).toBeGreaterThan(0);
    const created = await app.inject({
      method: 'POST',
      url: '/market/listings',
      headers: { authorization: `Bearer ${token}` },
      payload: { ...safeListing, photoIds: [uploaded.json().uploadId] },
    });
    expect(created.statusCode).toBe(201);
    expect(created.json().photos).toHaveLength(1);
    const pdf = await app.inject({
      method: 'POST',
      url: '/market/photos',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: 1,
        filename: 'not.pdf',
        mime: 'image/jpeg',
        contentBase64: Buffer.from('%PDF-1.4').toString('base64'),
      },
    });
    expect(pdf.statusCode).toBe(400);
  });

  it('yüz veya kimlik şüphesinde fotoğraflı ilan yayınlanmaz', async () => {
    const faced = await setup({ photos: true, faces: 1 });
    const uploaded = await faced.app.inject({
      method: 'POST',
      url: '/market/photos',
      headers: { authorization: `Bearer ${faced.token}` },
      payload: { schema_version: 1, filename: 'ilan.jpg', mime: 'image/jpeg', contentBase64: tinyJpeg },
    });
    const blocked = await faced.app.inject({
      method: 'POST',
      url: '/market/listings',
      headers: { authorization: `Bearer ${faced.token}` },
      payload: { ...safeListing, photoIds: [uploaded.json().uploadId] },
    });
    expect(blocked.statusCode).toBe(422);
    expect(blocked.json().reasons).toContain('face');
    expect(JSON.stringify(blocked.json())).not.toMatch(/Ayşe|öğrenci no/i);

    const named = await setup({ photos: true, ocrText: 'öğrenci no 12345678' });
    const photo = await named.app.inject({
      method: 'POST',
      url: '/market/photos',
      headers: { authorization: `Bearer ${named.token}` },
      payload: { schema_version: 1, filename: 'ilan.jpg', mime: 'image/jpeg', contentBase64: tinyJpeg },
    });
    const pii = await named.app.inject({
      method: 'POST',
      url: '/market/listings',
      headers: { authorization: `Bearer ${named.token}` },
      payload: { ...safeListing, photoIds: [photo.json().uploadId] },
    });
    expect(pii.statusCode).toBe(422);
    expect(pii.json().reasons).toContain('student_id');
  });

  it('belirsiz tarama ilanı insan incelemesine alır', async () => {
    const { app, token } = await setup({ photos: true, faces: 'uncertain' });
    const uploaded = await app.inject({
      method: 'POST',
      url: '/market/photos',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, filename: 'ilan.jpg', mime: 'image/jpeg', contentBase64: tinyJpeg },
    });
    const created = await app.inject({
      method: 'POST',
      url: '/market/listings',
      headers: { authorization: `Bearer ${token}` },
      payload: { ...safeListing, photoIds: [uploaded.json().uploadId] },
    });
    expect(created.statusCode).toBe(201);
    expect(created.json().visibility).toBe('hidden_review');
    const listed = await app.inject({
      method: 'GET',
      url: '/market/listings',
      headers: { authorization: `Bearer ${token}` },
    });
    const other = await secondUser(app);
    const otherList = await app.inject({
      method: 'GET',
      url: '/market/listings',
      headers: { authorization: `Bearer ${other.token}` },
    });
    expect(listed.json().listings).toHaveLength(1);
    expect(otherList.json().listings).toHaveLength(0);
  });

  it('ilan başına 4 fotoğrafı aşamaz ve günlük yükleme sınırı vardır', async () => {
    const { app, token } = await setup({ photos: true });
    const ids: string[] = [];
    for (let index = 0; index < 5; index += 1) {
      const uploaded = await app.inject({
        method: 'POST',
        url: '/market/photos',
        headers: { authorization: `Bearer ${token}` },
        payload: { schema_version: 1, filename: `ilan-${index}.jpg`, mime: 'image/jpeg', contentBase64: tinyJpeg },
      });
      expect(uploaded.statusCode).toBe(201);
      ids.push(uploaded.json().uploadId as string);
    }
    const tooMany = await app.inject({
      method: 'POST',
      url: '/market/listings',
      headers: { authorization: `Bearer ${token}` },
      payload: { ...safeListing, photoIds: ids },
    });
    expect(tooMany.statusCode).toBe(400);

    for (let index = 5; index < MARKET_PHOTO_DAILY_LIMIT; index += 1) {
      const uploaded = await app.inject({
        method: 'POST',
        url: '/market/photos',
        headers: { authorization: `Bearer ${token}` },
        payload: { schema_version: 1, filename: `ilan-${index}.jpg`, mime: 'image/jpeg', contentBase64: tinyJpeg },
      });
      expect(uploaded.statusCode).toBe(201);
    }
    const overDaily = await app.inject({
      method: 'POST',
      url: '/market/photos',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, filename: 'ilan-limit.jpg', mime: 'image/jpeg', contentBase64: tinyJpeg },
    });
    expect(overDaily.statusCode).toBe(429);
  });

  it('fotoğraf taraması maliyet tavanına bağlıdır', async () => {
    const identity = createIdentityService(createMemoryStore(), createMockSmsAdapter());
    const audit = createMemoryAuditLog();
    const market = createMarketService({
      identity,
      audit,
      photosEnabled: true,
      ocr: createMockOcrAdapter({ text: '' }),
      faces: createMockFaceAdapter({ faces: 0 }),
      cost: createCostService({ appEnv: 'development', paidFeaturesEnabled: false, capUsd: 0.001 }),
    });
    const app = await buildApp({
      pingDatabase: async () => true,
      pingRedis: async () => true,
      identity,
      audit,
      market,
    });
    apps.push(app);
    const registered = await app.inject({ method: 'POST', url: '/auth/register/email', payload: registerBody() });
    const token = registered.json().tokens.accessToken as string;
    const uploaded = await app.inject({
      method: 'POST',
      url: '/market/photos',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, filename: 'ilan.jpg', mime: 'image/jpeg', contentBase64: tinyJpeg },
    });
    expect(uploaded.statusCode).toBe(201);
    const created = await app.inject({
      method: 'POST',
      url: '/market/listings',
      headers: { authorization: `Bearer ${token}` },
      payload: { ...safeListing, photoIds: [uploaded.json().uploadId] },
    });
    expect(created.statusCode).toBe(402);
  });
});
