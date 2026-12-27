import { ADMIN_REFRESH_TOKEN_TTL_MS, GENERIC_AUTH_ERROR, REFRESH_TOKEN_TTL_MS, TOTP_REJECTED } from '@medsight/shared';
import { createMemoryAuditLog } from '../src/privacy/audit.ts';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.ts';
import { totpCode } from '../src/identity/crypto.ts';
import { createMemoryStore } from '../src/identity/memory-store.ts';
import { createIdentityService } from '../src/identity/service.ts';
import { createMockSmsAdapter } from '../src/identity/sms.ts';

const device = 'device-aaa-111';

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

describe('kimlik', () => {
  const apps: Array<Awaited<ReturnType<typeof buildApp>>> = [];

  afterEach(async () => {
    await Promise.all(apps.splice(0).map((app) => app.close()));
  });

  async function setup(now?: () => number) {
    const store = createMemoryStore();
    const sms = createMockSmsAdapter();
    const audit = createMemoryAuditLog(now);
    const identity = createIdentityService(store, sms, now, {
      onTotpFailure: (event) => {
        audit.append({
          actorPseudonym: event.actorPseudonym,
          action: 'totp_enable',
          detail: `reason=${event.reason}`,
        });
      },
    });
    const app = await buildApp({
      pingDatabase: async () => true,
      pingRedis: async () => true,
      identity,
      audit,
    });
    apps.push(app);
    return { app, identity, sms, store, audit };
  }

  it('e-posta ile kayıt olur ve profil döner', async () => {
    const { app } = await setup();
    const response = await app.inject({ method: 'POST', url: '/auth/register/email', payload: registerBody() });
    expect(response.statusCode).toBe(201);
    expect(response.json().profile.username).toBe('ayse_med');
  });

  it('aynı adı iki eşzamanlı kayıt alamaz', async () => {
    const { app } = await setup();
    const [first, second] = await Promise.all([
      app.inject({ method: 'POST', url: '/auth/register/email', payload: registerBody() }),
      app.inject({
        method: 'POST',
        url: '/auth/register/email',
        payload: registerBody({ email: 'baska@example.com', username: 'AYSE_MED' }),
      }),
    ]);
    const codes = [first.statusCode, second.statusCode].sort();
    expect(codes).toEqual([201, 400]);
  });

  it('Türkçe karakterli kullanıcı adını reddeder', async () => {
    const { app } = await setup();
    const response = await app.inject({
      method: 'POST',
      url: '/auth/register/email',
      payload: registerBody({ username: 'İrem_1' }),
    });
    expect(response.statusCode).toBe(400);
  });

  it('oturumsuz profil güncellemesi reddedilir ve bölüm hesaba yazılır', async () => {
    const { app } = await setup();
    const anonymous = await app.inject({
      method: 'PATCH',
      url: '/me',
      payload: { branch: 'anesthesia' },
    });
    expect(anonymous.statusCode).toBe(401);
    const registered = await app.inject({ method: 'POST', url: '/auth/register/email', payload: registerBody() });
    const token = registered.json().tokens.accessToken as string;
    const updated = await app.inject({
      method: 'PATCH',
      url: '/me',
      headers: { authorization: `Bearer ${token}` },
      payload: { branch: 'anesthesia' },
    });
    expect(updated.statusCode).toBe(200);
    expect(updated.json().branch).toBe('anesthesia');
    const me = await app.inject({
      method: 'GET',
      url: '/me',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(me.statusCode).toBe(200);
    expect(me.json().branch).toBe('anesthesia');
    const invalid = await app.inject({
      method: 'PATCH',
      url: '/me',
      headers: { authorization: `Bearer ${token}` },
      payload: { branch: 'custom-listede-yok' },
    });
    expect(invalid.statusCode).toBe(400);
  });

  it('giriş hatası hesabın varlığını açıklamaz', async () => {
    const { app } = await setup();
    await app.inject({ method: 'POST', url: '/auth/register/email', payload: registerBody() });
    const missing = await app.inject({
      method: 'POST',
      url: '/auth/login/email',
      payload: { email: 'yok@example.com', password: 'GucluParola1', deviceId: device },
    });
    const wrong = await app.inject({
      method: 'POST',
      url: '/auth/login/email',
      payload: { email: 'ayse@example.com', password: 'yanlis-parola', deviceId: device },
    });
    expect(missing.statusCode).toBe(401);
    expect(wrong.statusCode).toBe(401);
    expect(missing.json().error).toBe(GENERIC_AUTH_ERROR);
    expect(wrong.json().error).toBe(GENERIC_AUTH_ERROR);
  });

  it('OTP süresi dolmuş, tekrar kullanılmış ve sınır aşılmış durumları reddeder', async () => {
    let current = 1_000_000;
    const { app, sms } = await setup(() => current);
    await app.inject({ method: 'POST', url: '/auth/otp/request', payload: { phone: '+905551112233' } });
    const code = sms.lastCodeFor('+905551112233');
    expect(code).toBeTruthy();
    current += 6 * 60 * 1000;
    const expired = await app.inject({
      method: 'POST',
      url: '/auth/otp/verify',
      payload: {
        phone: '+905551112233',
        code,
        deviceId: device,
        username: 'otp_user',
        displayName: 'Otp User',
        declaredRole: 'enthusiast',
        branch: 'medicine',
        adultConfirmed: true,
      },
    });
    expect(expired.statusCode).toBe(401);

    current = 2_000_000;
    await app.inject({ method: 'POST', url: '/auth/otp/request', payload: { phone: '+905551112244' } });
    const fresh = sms.lastCodeFor('+905551112244');
    const first = await app.inject({
      method: 'POST',
      url: '/auth/otp/verify',
      payload: {
        phone: '+905551112244',
        code: fresh,
        deviceId: device,
        username: 'otp_user2',
        displayName: 'Otp User',
        declaredRole: 'worker',
        branch: 'pharmacy',
        adultConfirmed: true,
      },
    });
    expect(first.statusCode).toBe(200);
    const reused = await app.inject({
      method: 'POST',
      url: '/auth/otp/verify',
      payload: { phone: '+905551112244', code: fresh, deviceId: device },
    });
    expect(reused.statusCode).toBe(401);

    await app.inject({ method: 'POST', url: '/auth/otp/request', payload: { phone: '+905551112255' } });
    await app.inject({ method: 'POST', url: '/auth/otp/request', payload: { phone: '+905551112255' } });
    await app.inject({ method: 'POST', url: '/auth/otp/request', payload: { phone: '+905551112255' } });
    const limited = await app.inject({ method: 'POST', url: '/auth/otp/request', payload: { phone: '+905551112255' } });
    expect(limited.statusCode).toBe(429);
  });

  it('parola değişince eski token reddedilir', async () => {
    const { app } = await setup();
    const registered = await app.inject({ method: 'POST', url: '/auth/register/email', payload: registerBody() });
    const oldToken = registered.json().tokens.accessToken as string;
    const changed = await app.inject({
      method: 'POST',
      url: '/auth/password',
      headers: { authorization: `Bearer ${oldToken}` },
      payload: { currentPassword: 'GucluParola1', newPassword: 'YeniParola2' },
    });
    expect(changed.statusCode).toBe(200);
    const stale = await app.inject({
      method: 'GET',
      url: '/me',
      headers: { authorization: `Bearer ${oldToken}` },
    });
    expect(stale.statusCode).toBe(401);
  });

  it('30. günden önce giriş silmeyi iptal eder', async () => {
    let current = 10_000;
    const { app } = await setup(() => current);
    const registered = await app.inject({ method: 'POST', url: '/auth/register/email', payload: registerBody() });
    const token = registered.json().tokens.accessToken as string;
    const requested = await app.inject({
      method: 'POST',
      url: '/me/delete-request',
      headers: { authorization: `Bearer ${token}` },
      payload: { confirmed: true, acknowledgeGraceDays: 30 },
    });
    expect(requested.statusCode).toBe(200);
    current += 10 * 24 * 60 * 60 * 1000;
    const login = await app.inject({
      method: 'POST',
      url: '/auth/login/email',
      payload: { email: 'ayse@example.com', password: 'GucluParola1', deviceId: device },
    });
    expect(login.statusCode).toBe(200);
    expect(login.json().profile.status).toBe('active');
  });

  it('süre dolunca kişisel veri ve özel notlar kalmaz', async () => {
    let current = 10_000;
    const { app, identity } = await setup(() => current);
    const registered = await app.inject({ method: 'POST', url: '/auth/register/email', payload: registerBody() });
    const userId = registered.json().profile.id as string;
    identity.seedPrivateNote(userId, 'özel not');
    const token = registered.json().tokens.accessToken as string;
    await app.inject({
      method: 'POST',
      url: '/me/delete-request',
      headers: { authorization: `Bearer ${token}` },
      payload: { confirmed: true, acknowledgeGraceDays: 30 },
    });
    current += 31 * 24 * 60 * 60 * 1000;
    await identity.anonymizeDueAccounts();
    const user = identity.store.getUserById(userId);
    expect(user?.email).toBeNull();
    expect(user?.phone).toBeNull();
    expect(user?.privateNotes).toEqual([]);
    expect(user?.status).toBe('anonymized');
  });

  it('admin 2FA olmadan yükseltilemez ve 2FA sonrası TOTP ister', async () => {
    const { app, identity } = await setup();
    const registered = await app.inject({ method: 'POST', url: '/auth/register/email', payload: registerBody() });
    const userId = registered.json().profile.id as string;
    expect(() => identity.promoteAdmin(userId)).toThrow(/2FA/);
    const token = registered.json().tokens.accessToken as string;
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
    const without = await app.inject({
      method: 'POST',
      url: '/auth/login/email',
      payload: { email: 'ayse@example.com', password: 'GucluParola1', deviceId: device },
    });
    expect(without.statusCode).toBe(401);
    const withTotp = await app.inject({
      method: 'POST',
      url: '/auth/login/email',
      payload: { email: 'ayse@example.com', password: 'GucluParola1', deviceId: device, totp: totpCode(secret) },
    });
    expect(withTotp.statusCode).toBe(200);
    expect(withTotp.json().profile.role).toBe('admin');
  });

  it('yanlış 2FA kodu oturumu düşürmez ve kayda sır yazmaz', async () => {
    const current = Date.parse('2026-12-27T12:00:00.000Z');
    const { app, audit } = await setup(() => current);
    const registered = await app.inject({ method: 'POST', url: '/auth/register/email', payload: registerBody() });
    const token = registered.json().tokens.accessToken as string;
    const setupTotp = await app.inject({
      method: 'POST',
      url: '/auth/2fa/setup',
      headers: { authorization: `Bearer ${token}` },
    });
    const secret = setupTotp.json().secret as string;
    const wrong = await app.inject({
      method: 'POST',
      url: '/auth/2fa/enable',
      headers: { authorization: `Bearer ${token}` },
      payload: { code: '000000' },
    });
    expect(wrong.statusCode).toBe(401);
    expect(wrong.json().error).toBe(TOTP_REJECTED);
    const stillIn = await app.inject({ method: 'GET', url: '/me', headers: { authorization: `Bearer ${token}` } });
    expect(stillIn.statusCode).toBe(200);
    const skewedCode = totpCode(secret, current + 3 * 60 * 1000);
    const skewed = await app.inject({
      method: 'POST',
      url: '/auth/2fa/enable',
      headers: { authorization: `Bearer ${token}` },
      payload: { code: skewedCode },
    });
    expect(skewed.statusCode).toBe(401);
    const missing = await app.inject({
      method: 'POST',
      url: '/auth/2fa/enable',
      payload: { code: '123456' },
    });
    expect(missing.statusCode).toBe(401);
    const logged = audit.list().filter((item) => item.action === 'totp_enable');
    expect(logged.map((item) => item.detail)).toEqual(['reason=code', 'reason=clock', 'reason=session']);
    const dump = JSON.stringify(logged);
    expect(dump).not.toContain(secret);
    expect(dump).not.toContain('000000');
    expect(dump).not.toContain(skewedCode);
    expect(dump).not.toContain('123456');
  });

  it('2FA kurulunca TOTP ister', async () => {
    const { app } = await setup();
    const registered = await app.inject({ method: 'POST', url: '/auth/register/email', payload: registerBody() });
    const token = registered.json().tokens.accessToken as string;
    const setupTotp = await app.inject({
      method: 'POST',
      url: '/auth/2fa/setup',
      headers: { authorization: `Bearer ${token}` },
    });
    const secret = setupTotp.json().secret as string;
    const enabled = await app.inject({
      method: 'POST',
      url: '/auth/2fa/enable',
      headers: { authorization: `Bearer ${token}` },
      payload: { code: totpCode(secret) },
    });
    expect(enabled.statusCode).toBe(200);
    const without = await app.inject({
      method: 'POST',
      url: '/auth/login/email',
      payload: { email: 'ayse@example.com', password: 'GucluParola1', deviceId: 'device-bbb-222' },
    });
    expect(without.statusCode).toBe(401);
    const withTotp = await app.inject({
      method: 'POST',
      url: '/auth/login/email',
      payload: {
        email: 'ayse@example.com',
        password: 'GucluParola1',
        deviceId: 'device-bbb-222',
        totp: totpCode(secret),
      },
    });
    expect(withTotp.statusCode).toBe(200);
  });

  it('OTP deneme sınırı aşılınca reddeder', async () => {
    const { app, sms } = await setup();
    await app.inject({ method: 'POST', url: '/auth/otp/request', payload: { phone: '+905551112266' } });
    for (let index = 0; index < 5; index += 1) {
      const failed = await app.inject({
        method: 'POST',
        url: '/auth/otp/verify',
        payload: { phone: '+905551112266', code: '000000', deviceId: device },
      });
      expect(failed.statusCode).toBe(401);
    }
    const limited = await app.inject({
      method: 'POST',
      url: '/auth/otp/verify',
      payload: {
        phone: '+905551112266',
        code: sms.lastCodeFor('+905551112266'),
        deviceId: device,
        username: 'otp_limit',
        displayName: 'Otp Limit',
        declaredRole: 'student',
        branch: 'nursing',
        adultConfirmed: true,
      },
    });
    expect(limited.statusCode).toBe(429);
  });

  it('giriş çerezleri kalıcıdır ve HttpOnly SameSite taşır', async () => {
    const { app } = await setup();
    const registered = await app.inject({ method: 'POST', url: '/auth/register/email', payload: registerBody() });
    const cookies = registered.headers['set-cookie'];
    const list = Array.isArray(cookies) ? cookies : cookies ? [cookies] : [];
    const joined = list.join('\n');
    expect(joined).toMatch(/medsight_access=/);
    expect(joined).toMatch(/medsight_refresh=/);
    expect(joined).toMatch(/HttpOnly/i);
    expect(joined).toMatch(/SameSite=Lax/i);
    expect(joined).toMatch(/Max-Age=/i);
    const refreshCookie = list.find((item) => item.startsWith('medsight_refresh='));
    expect(refreshCookie).toBeTruthy();
    const maxAge = Number(/Max-Age=(\d+)/i.exec(refreshCookie ?? '')?.[1]);
    expect(maxAge).toBeGreaterThan(REFRESH_TOKEN_TTL_MS / 1000 - 5);
    expect(maxAge).toBeLessThanOrEqual(REFRESH_TOKEN_TTL_MS / 1000);
  });

  it('eşzamanlı yenilemede yalnızca bir istek başarılı olur ve kart değişir', async () => {
    const { app } = await setup();
    const registered = await app.inject({ method: 'POST', url: '/auth/register/email', payload: registerBody() });
    const refresh = registered.json().tokens.refreshToken as string;
    const [first, second] = await Promise.all([
      app.inject({ method: 'POST', url: '/auth/refresh', payload: { refreshToken: refresh, deviceId: device } }),
      app.inject({ method: 'POST', url: '/auth/refresh', payload: { refreshToken: refresh, deviceId: device } }),
    ]);
    const codes = [first.statusCode, second.statusCode].sort();
    expect(codes).toEqual([200, 401]);
    const winner = first.statusCode === 200 ? first : second;
    expect(winner.json().tokens.refreshToken).not.toBe(refresh);
  });

  it('yönetici oturumu 12 saat sürer, normal kullanıcı 30 gün kalır', async () => {
    let current = Date.parse('2026-12-27T12:00:00.000Z');
    const { app, identity } = await setup(() => current);
    const registered = await app.inject({ method: 'POST', url: '/auth/register/email', payload: registerBody() });
    expect(registered.json().tokens.refreshExpiresAt).toBe(current + REFRESH_TOKEN_TTL_MS);
    const userId = registered.json().profile.id as string;
    const token = registered.json().tokens.accessToken as string;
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
      payload: { code: totpCode(secret, current) },
    });
    identity.promoteAdmin(userId);
    const adminLogin = await app.inject({
      method: 'POST',
      url: '/auth/login/email',
      payload: { email: 'ayse@example.com', password: 'GucluParola1', deviceId: device, totp: totpCode(secret, current) },
    });
    expect(adminLogin.statusCode).toBe(200);
    expect(adminLogin.json().profile.role).toBe('admin');
    expect(adminLogin.json().tokens.refreshExpiresAt).toBe(current + ADMIN_REFRESH_TOKEN_TTL_MS);
    current += 60 * 60 * 1000;
    const renewed = await app.inject({
      method: 'POST',
      url: '/auth/refresh',
      payload: { refreshToken: adminLogin.json().tokens.refreshToken, deviceId: device },
    });
    expect(renewed.statusCode).toBe(200);
    expect(renewed.json().tokens.refreshExpiresAt).toBe(current + ADMIN_REFRESH_TOKEN_TTL_MS);
  });

  it('yenileme eski erişim tokenını geçersiz kılar ve tüm cihaz çıkışı çalışır', async () => {
    const { app } = await setup();
    const registered = await app.inject({ method: 'POST', url: '/auth/register/email', payload: registerBody() });
    const access = registered.json().tokens.accessToken as string;
    const refresh = registered.json().tokens.refreshToken as string;
    const renewed = await app.inject({
      method: 'POST',
      url: '/auth/refresh',
      payload: { refreshToken: refresh, deviceId: device },
    });
    expect(renewed.statusCode).toBe(200);
    const stale = await app.inject({ method: 'GET', url: '/me', headers: { authorization: `Bearer ${access}` } });
    expect(stale.statusCode).toBe(401);
    const nextAccess = renewed.json().tokens.accessToken as string;
    const logoutAll = await app.inject({
      method: 'POST',
      url: '/auth/logout-all',
      headers: { authorization: `Bearer ${nextAccess}` },
    });
    expect(logoutAll.statusCode).toBe(200);
    const after = await app.inject({
      method: 'GET',
      url: '/me',
      headers: { authorization: `Bearer ${nextAccess}` },
    });
    expect(after.statusCode).toBe(401);
  });

  it('dondurulan hesap girişte genel hata yerine dondurma bilgisi verir ve geri açılır', async () => {
    const { app } = await setup();
    const registered = await app.inject({ method: 'POST', url: '/auth/register/email', payload: registerBody() });
    const token = registered.json().tokens.accessToken as string;
    const frozen = await app.inject({
      method: 'POST',
      url: '/me/freeze',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(frozen.statusCode).toBe(200);
    const login = await app.inject({
      method: 'POST',
      url: '/auth/login/email',
      payload: { email: 'ayse@example.com', password: 'GucluParola1', deviceId: device },
    });
    expect(login.statusCode).toBe(403);
    const restored = await app.inject({
      method: 'POST',
      url: '/auth/unfreeze',
      payload: { email: 'ayse@example.com', password: 'GucluParola1', deviceId: device },
    });
    expect(restored.statusCode).toBe(200);
    expect(restored.json().profile.status).toBe('active');
  });
});
