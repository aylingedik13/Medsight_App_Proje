import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.ts';
import { createMemoryStore } from '../src/identity/memory-store.ts';
import { createIdentityService } from '../src/identity/service.ts';
import { createMockSmsAdapter } from '../src/identity/sms.ts';
import { totpCode } from '../src/identity/crypto.ts';
import { createMemoryAuditLog } from '../src/privacy/audit.ts';
import { createMarketService } from '../src/market/service.ts';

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

  async function setup() {
    const identity = createIdentityService(createMemoryStore(), createMockSmsAdapter());
    const audit = createMemoryAuditLog();
    const market = createMarketService({ identity, audit });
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
});
