import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.ts';
import { createMemoryAuditLog } from '../src/privacy/audit.ts';
import { createCostService } from '../src/privacy/cost-service.ts';
import { createMockFaceAdapter } from '../src/privacy/faces.ts';
import { createMockOcrAdapter } from '../src/privacy/ocr.ts';
import { AUDIT_APPEND_ONLY_SQL } from '../src/privacy/audit.ts';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const device = 'device-priv-001';
const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]).toString('base64');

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

describe('gizlilik kapısı', () => {
  const apps: Array<Awaited<ReturnType<typeof buildApp>>> = [];

  afterEach(async () => {
    await Promise.all(apps.splice(0).map((app) => app.close()));
  });

  async function setup(overrides: Parameters<typeof buildApp>[0] extends infer T ? Partial<T> : never = {}) {
    const app = await buildApp({
      pingDatabase: async () => true,
      pingRedis: async () => true,
      ...overrides,
    });
    apps.push(app);
    const registered = await app.inject({ method: 'POST', url: '/auth/register/email', payload: registerBody() });
    const token = registered.json().tokens.accessToken as string;
    return { app, token };
  }

  it('OCR çökünce yayını engeller', async () => {
    const { app, token } = await setup({ ocr: createMockOcrAdapter({ fail: true }) });
    const uploaded = await app.inject({
      method: 'POST',
      url: '/uploads',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, filename: 'vaka.png', mime: 'image/png', contentBase64: png },
    });
    expect(uploaded.statusCode).toBe(201);
    const published = await app.inject({
      method: 'POST',
      url: '/publish',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: 1,
        text: 'eğitim notu',
        uploadId: uploaded.json().uploadId,
        visibility: 'private',
      },
    });
    expect(published.statusCode).toBe(422);
    expect(published.json().piiCategories).toContain('ocr_failed');
  });

  it('döndürülmüş veya bulanık görseli belirsiz sayıp engeller', async () => {
    const { app, token } = await setup({ ocr: createMockOcrAdapter({ quality: 'blurry' }) });
    const uploaded = await app.inject({
      method: 'POST',
      url: '/uploads',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, filename: 'vaka.png', mime: 'image/png', contentBase64: png },
    });
    const published = await app.inject({
      method: 'POST',
      url: '/publish',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: 1,
        uploadId: uploaded.json().uploadId,
        visibility: 'private',
      },
    });
    expect(published.statusCode).toBe(422);
    expect(published.json().piiCategories).toContain('uncertain');
  });

  it('yüz bulunan görseli yayınlamaz', async () => {
    const { app, token } = await setup({ faces: createMockFaceAdapter({ faces: 1 }) });
    const uploaded = await app.inject({
      method: 'POST',
      url: '/uploads',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, filename: 'yuz.png', mime: 'image/png', contentBase64: png },
    });
    const published = await app.inject({
      method: 'POST',
      url: '/publish',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, uploadId: uploaded.json().uploadId, visibility: 'private' },
    });
    expect(published.statusCode).toBe(422);
    expect(published.json().piiCategories).toContain('face');
  });

  it('lisanssız genel içeriği geçirmez', async () => {
    const { app, token } = await setup();
    const published = await app.inject({
      method: 'POST',
      url: '/publish',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, text: 'Kalp debisi notu', visibility: 'public' },
    });
    expect(published.statusCode).toBe(422);
    expect(published.json().reasons).toContain('missing_license');
  });

  it('temiz özel notu geçirir', async () => {
    const { app, token } = await setup();
    const published = await app.inject({
      method: 'POST',
      url: '/publish',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 1, text: 'Kalp debisi eğitim notu', visibility: 'private' },
    });
    expect(published.statusCode).toBe(200);
    expect(published.json().allowed).toBe(true);
  });

  it('denetim kaydında güncelleme ve silme reddedilir', () => {
    const log = createMemoryAuditLog();
    const row = log.append({ actorPseudonym: 'abcd', action: 'publish_allowed', detail: 'private' });
    expect(() => log.update(row.id, { action: 'x' })).toThrow(/güncellenemez/);
    expect(() => log.remove(row.id)).toThrow(/silinemez/);
    const sql = readFileSync(
      path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../prisma/migrations/0002_privacy/migration.sql'),
      'utf8',
    );
    expect(sql).toMatch(/append-only/);
    expect(AUDIT_APPEND_ONLY_SQL).toMatch(/BEFORE UPDATE OR DELETE/);
  });

  it('tavan dolunca ücretli çağrı reddedilir', async () => {
    const cost = createCostService({
      appEnv: 'development',
      paidFeaturesEnabled: true,
      capUsd: 0.005,
    });
    const { app, token } = await setup({ cost, paidFeaturesEnabled: true, capUsd: 0.005 });
    const paid = await app.inject({
      method: 'POST',
      url: '/paid/preview',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(paid.statusCode).toBe(402);
    expect(paid.json().error).toMatch(/Ücretli özellik kotası doldu/);
  });

  it('eşzamanlı isteklerle kota aşılamaz', async () => {
    const cost = createCostService({
      appEnv: 'development',
      paidFeaturesEnabled: true,
      capUsd: 5,
      quota: {
        freeDaily: 1,
        freeMonthly: 1,
        proDaily: 1,
        proMonthly: 1,
        ipPerMinute: 60,
        userPerMinute: 40,
        devicePerMinute: 40,
        burstWindowMs: 10_000,
        burstLimit: 25,
      },
    });
    const { app, token } = await setup({ cost, paidFeaturesEnabled: true });
    const [first, second] = await Promise.all([
      app.inject({ method: 'POST', url: '/paid/preview', headers: { authorization: `Bearer ${token}` } }),
      app.inject({ method: 'POST', url: '/paid/preview', headers: { authorization: `Bearer ${token}` } }),
    ]);
    const codes = [first.statusCode, second.statusCode].sort();
    expect(codes).toEqual([200, 429]);
  });

  it('bot patlamasını durdurur', async () => {
    const { app, token } = await setup();
    const results = [];
    for (let i = 0; i < 30; i += 1) {
      results.push(
        await app.inject({
          method: 'POST',
          url: '/publish',
          headers: { authorization: `Bearer ${token}` },
          payload: { schema_version: 1, text: 'Kalp debisi eğitim notu', visibility: 'private' },
        }),
      );
    }
    expect(results.some((item) => item.statusCode === 429)).toBe(true);
  });

  it('tür uyuşmazlığını karantinada reddeder', async () => {
    const { app, token } = await setup();
    const uploaded = await app.inject({
      method: 'POST',
      url: '/uploads',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: 1,
        filename: 'sahte.jpg',
        mime: 'image/jpeg',
        contentBase64: png,
      },
    });
    expect(uploaded.statusCode).toBe(400);
  });
});
