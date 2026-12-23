import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.ts';

describe('API', () => {
  const apps: Array<Awaited<ReturnType<typeof buildApp>>> = [];

  afterEach(async () => {
    await Promise.all(apps.splice(0).map((app) => app.close()));
  });

  it('sağlıklı bağımlılıklarda /health 200 döner', async () => {
    const app = await buildApp({
      pingDatabase: async () => true,
      pingRedis: async () => true,
    });
    apps.push(app);
    const response = await app.inject({ method: 'GET', url: '/health' });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ status: 'ok', database: 'up', redis: 'up' });
  });

  it('veritabanı kapalıyken /health 503 döner', async () => {
    const app = await buildApp({
      pingDatabase: async () => false,
      pingRedis: async () => true,
    });
    apps.push(app);
    const response = await app.inject({ method: 'GET', url: '/health' });
    expect(response.statusCode).toBe(503);
    expect(response.json()).toMatchObject({ status: 'degraded', database: 'down' });
  });

  it('sürümsüz kaydı reddeder', async () => {
    const app = await buildApp({
      pingDatabase: async () => true,
      pingRedis: async () => true,
    });
    apps.push(app);
    const response = await app.inject({
      method: 'POST',
      url: '/records/note',
      payload: { id: 'n1', body: 'not' },
    });
    expect(response.statusCode).toBe(400);
  });

  it('bilinmeyen sürümlü kaydı reddeder', async () => {
    const app = await buildApp({
      pingDatabase: async () => true,
      pingRedis: async () => true,
    });
    apps.push(app);
    const response = await app.inject({
      method: 'POST',
      url: '/records/case',
      payload: { schema_version: 42, id: 'c1', title: 'vaka' },
    });
    expect(response.statusCode).toBe(400);
  });

  it('geçerli sürümlü kaydı kabul eder', async () => {
    const app = await buildApp({
      pingDatabase: async () => true,
      pingRedis: async () => true,
    });
    apps.push(app);
    const response = await app.inject({
      method: 'POST',
      url: '/records/reference',
      payload: { schema_version: 1, id: 'r1', citation: 'WHO' },
    });
    expect(response.statusCode).toBe(201);
  });
});
