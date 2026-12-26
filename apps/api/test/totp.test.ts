import { afterEach, describe, expect, it } from 'vitest';
import { totpSetupResponseSchema } from '@medsight/shared';
import { buildApp } from '../src/app.ts';
import { decodeBase32, totpCode, verifyTotp } from '../src/identity/crypto.ts';
import { createMemoryStore } from '../src/identity/memory-store.ts';
import { createIdentityService } from '../src/identity/service.ts';
import { createMockSmsAdapter } from '../src/identity/sms.ts';
import { encodeQrMatrix } from '../src/identity/totp-qr.ts';

const device = 'device-totp-1';

function registerBody() {
  return {
    email: 'ayse@example.com',
    password: 'GucluParola1',
    username: 'ayse_med',
    displayName: 'Ayşe Yılmaz',
    declaredRole: 'student',
    branch: 'nursing',
    adultConfirmed: true,
    deviceId: device,
  };
}

describe('TOTP Base32', () => {
  const apps: Array<Awaited<ReturnType<typeof buildApp>>> = [];

  afterEach(async () => {
    await Promise.all(apps.splice(0).map((app) => app.close()));
  });

  async function setup() {
    const store = createMemoryStore();
    const identity = createIdentityService(store, createMockSmsAdapter());
    const app = await buildApp({
      pingDatabase: async () => true,
      pingRedis: async () => true,
      identity,
    });
    apps.push(app);
    return { app, identity, store };
  }

  it('RFC 6238 Base32 sırrıyla kod üretir', () => {
    const secret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
    expect(decodeBase32(secret)?.toString('ascii')).toBe('12345678901234567890');
    expect(totpCode(secret, 59_000)).toBe('287082');
    expect(verifyTotp(secret, '287082', 59_000)).toBe(true);
  });

  it('kurulum Base32 sır, otpauth bağlantısı ve QR döner', async () => {
    const { app } = await setup();
    const registered = await app.inject({ method: 'POST', url: '/auth/register/email', payload: registerBody() });
    const token = registered.json().tokens.accessToken as string;
    const setupTotp = await app.inject({
      method: 'POST',
      url: '/auth/2fa/setup',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(setupTotp.statusCode).toBe(200);
    const body = totpSetupResponseSchema.parse(setupTotp.json());
    expect(body.secret).toMatch(/^[A-Z2-7]{32}$/);
    expect(body.secret).not.toMatch(/^[0-9a-f]+$/);
    expect(body.otpauthUrl).toContain('issuer=MEDSIGHT');
    expect(body.otpauthUrl).toContain(encodeURIComponent('MEDSIGHT:ayse@example.com'));
    expect(body.otpauthUrl).toContain(`secret=${body.secret}`);
    expect(body.qrDataUrl.startsWith('data:image/png;base64,')).toBe(true);
    const matrix = encodeQrMatrix(body.otpauthUrl);
    expect(matrix[0]?.[0]).toBe(true);
    expect(matrix[0]?.[6]).toBe(true);
    expect(matrix[3]?.[3]).toBe(true);
  });

  it('Base32 sırla üretilen kod 2FA açar', async () => {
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
    expect(enabled.json().profile.totpEnabled).toBe(true);
  });

  it('yanlış kod 2FA açmaz', async () => {
    const { app } = await setup();
    const registered = await app.inject({ method: 'POST', url: '/auth/register/email', payload: registerBody() });
    const token = registered.json().tokens.accessToken as string;
    await app.inject({
      method: 'POST',
      url: '/auth/2fa/setup',
      headers: { authorization: `Bearer ${token}` },
    });
    const enabled = await app.inject({
      method: 'POST',
      url: '/auth/2fa/enable',
      headers: { authorization: `Bearer ${token}` },
      payload: { code: '000000' },
    });
    expect(enabled.statusCode).toBe(401);
  });

  it('yarım kalan kurulumu sıfırlar ve eski kodu reddeder', async () => {
    const { app, store } = await setup();
    const registered = await app.inject({ method: 'POST', url: '/auth/register/email', payload: registerBody() });
    const token = registered.json().tokens.accessToken as string;
    const userId = registered.json().profile.id as string;
    const stored = store.getUserById(userId);
    if (!stored) throw new Error('kullanıcı yok');
    store.updateUser({
      ...stored,
      totpSecret: 'aa'.repeat(20),
      totpEnabled: false,
    });
    const first = await app.inject({
      method: 'POST',
      url: '/auth/2fa/setup',
      headers: { authorization: `Bearer ${token}` },
    });
    const firstSecret = first.json().secret as string;
    const second = await app.inject({
      method: 'POST',
      url: '/auth/2fa/setup',
      headers: { authorization: `Bearer ${token}` },
    });
    const secondSecret = second.json().secret as string;
    expect(secondSecret).not.toBe(firstSecret);
    const stale = await app.inject({
      method: 'POST',
      url: '/auth/2fa/enable',
      headers: { authorization: `Bearer ${token}` },
      payload: { code: totpCode(firstSecret) },
    });
    expect(stale.statusCode).toBe(401);
    const enabled = await app.inject({
      method: 'POST',
      url: '/auth/2fa/enable',
      headers: { authorization: `Bearer ${token}` },
      payload: { code: totpCode(secondSecret) },
    });
    expect(enabled.statusCode).toBe(200);
  });

  it('açılmış 2FA kurulumunu yeniden başlatmaz', async () => {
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
    const nextToken = enabled.json().tokens.accessToken as string;
    const again = await app.inject({
      method: 'POST',
      url: '/auth/2fa/setup',
      headers: { authorization: `Bearer ${nextToken}` },
    });
    expect(again.statusCode).toBe(409);
  });
});
