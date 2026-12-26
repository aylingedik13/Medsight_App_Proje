import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.ts';
import { createMemoryStore } from '../src/identity/memory-store.ts';
import { createIdentityService } from '../src/identity/service.ts';
import { createMockSmsAdapter } from '../src/identity/sms.ts';
import { createCostService } from '../src/privacy/cost-service.ts';
import { createMockFaceAdapter } from '../src/privacy/faces.ts';
import { createMockOcrAdapter } from '../src/privacy/ocr.ts';
import { createReliefService } from '../src/relief/service.ts';

const device = 'device-relief-001';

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

function variedJpeg(): string {
  const bytes = new Uint8Array(512);
  bytes[0] = 0xff;
  bytes[1] = 0xd8;
  bytes[2] = 0xff;
  bytes[3] = 0xc0;
  bytes[4] = 0x00;
  bytes[5] = 0x0b;
  bytes[6] = 0x08;
  bytes[7] = 0x02;
  bytes[8] = 0x58;
  bytes[9] = 0x03;
  bytes[10] = 0x20;
  for (let i = 11; i < bytes.length; i += 1) {
    bytes[i] = i % 256;
  }
  return Buffer.from(bytes).toString('base64');
}

function flatJpeg(): string {
  const bytes = new Uint8Array(512);
  bytes.fill(0x80);
  bytes[0] = 0xff;
  bytes[1] = 0xd8;
  bytes[2] = 0xff;
  return Buffer.from(bytes).toString('base64');
}

async function waitForJob(
  app: Awaited<ReturnType<typeof buildApp>>,
  token: string,
  jobId: string,
): Promise<{ status: string; reason?: string; scene?: { anatomicalReference: boolean; labelTr: string; confidence: number } }> {
  for (let i = 0; i < 30; i += 1) {
    const response = await app.inject({
      method: 'GET',
      url: `/relief/jobs/${jobId}`,
      headers: { authorization: `Bearer ${token}` },
    });
    const body = response.json() as {
      status: string;
      reason?: string;
      scene?: { anatomicalReference: boolean; labelTr: string; confidence: number };
    };
    if (body.status === 'done' || body.status === 'failed' || body.status === 'cancelled' || body.status === 'timeout') {
      return body;
    }
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  throw new Error('İş zamanında bitmedi');
}

describe('Faz 13 2D-to-3D', () => {
  const apps: Array<Awaited<ReturnType<typeof buildApp>>> = [];

  afterEach(async () => {
    await Promise.all(apps.splice(0).map((app) => app.close()));
  });

  async function setup(overrides?: {
    faces?: number | 'failed' | 'uncertain';
    ocrText?: string;
    dailyLimit?: number;
    jobDelayMs?: number;
    jobTimeoutMs?: number;
    jobCostUsd?: number;
    jobMaxUsd?: number;
  }) {
    const identity = createIdentityService(createMemoryStore(), createMockSmsAdapter());
    const cost = createCostService({ appEnv: 'development', paidFeaturesEnabled: false, capUsd: 5 });
    const relief = createReliefService({
      identity,
      cost,
      ocr: createMockOcrAdapter({ text: overrides?.ocrText ?? '' }),
      faces: createMockFaceAdapter({ faces: overrides?.faces ?? 0 }),
      jobDelayMs: overrides?.jobDelayMs ?? 15,
      jobTimeoutMs: overrides?.jobTimeoutMs ?? 8_000,
      ...(overrides?.dailyLimit !== undefined ? { dailyLimit: overrides.dailyLimit } : {}),
      ...(overrides?.jobCostUsd !== undefined ? { jobCostUsd: overrides.jobCostUsd } : {}),
      ...(overrides?.jobMaxUsd !== undefined ? { jobMaxUsd: overrides.jobMaxUsd } : {}),
    });
    const app = await buildApp({
      pingDatabase: async () => true,
      pingRedis: async () => true,
      identity,
      cost,
      relief,
      ocr: createMockOcrAdapter({ text: overrides?.ocrText ?? '' }),
      faces: createMockFaceAdapter({ faces: overrides?.faces ?? 0 }),
    });
    apps.push(app);
    const registered = await app.inject({ method: 'POST', url: '/auth/register/email', payload: registerBody() });
    const token = registered.json().tokens.accessToken as string;
    return { app, token };
  }

  it('tahta fotoğrafından yaklaşık sahne üretir', async () => {
    const { app, token } = await setup();
    const started = await app.inject({
      method: 'POST',
      url: '/relief/jobs',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: 1,
        filename: 'tahta.jpg',
        mime: 'image/jpeg',
        contentBase64: variedJpeg(),
        source: 'camera',
      },
    });
    expect(started.statusCode).toBe(202);
    const done = await waitForJob(app, token, started.json().id as string);
    expect(done.status).toBe('done');
    expect(done.scene?.anatomicalReference).toBe(false);
    expect(done.scene?.labelTr).toBe('Yaklaşık görselleştirme');
    expect(done.scene?.confidence).toBeGreaterThanOrEqual(0.8);
  });

  it('düşük güvende sonuç sunmaz', async () => {
    const { app, token } = await setup();
    const started = await app.inject({
      method: 'POST',
      url: '/relief/jobs',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: 1,
        filename: 'duz.jpg',
        mime: 'image/jpeg',
        contentBase64: flatJpeg(),
      },
    });
    expect(started.statusCode).toBe(202);
    const done = await waitForJob(app, token, started.json().id as string);
    expect(done.status).toBe('failed');
    expect(done.reason).toBe('low_confidence');
    expect(done.scene).toBeUndefined();
  });

  it('insan yüzü içeren görseli reddeder', async () => {
    const { app, token } = await setup({ faces: 1 });
    const started = await app.inject({
      method: 'POST',
      url: '/relief/jobs',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: 1,
        filename: 'sinif.jpg',
        mime: 'image/jpeg',
        contentBase64: variedJpeg(),
      },
    });
    const done = await waitForJob(app, token, started.json().id as string);
    expect(done.status).toBe('failed');
    expect(done.reason).toBe('face');
  });

  it('işi iptal eder ve zaman aşımına düşürür', async () => {
    const cancelSetup = await setup({ jobDelayMs: 80 });
    const started = await cancelSetup.app.inject({
      method: 'POST',
      url: '/relief/jobs',
      headers: { authorization: `Bearer ${cancelSetup.token}` },
      payload: {
        schema_version: 1,
        filename: 'tahta.jpg',
        mime: 'image/jpeg',
        contentBase64: variedJpeg(),
      },
    });
    const cancelled = await cancelSetup.app.inject({
      method: 'POST',
      url: `/relief/jobs/${started.json().id as string}/cancel`,
      headers: { authorization: `Bearer ${cancelSetup.token}` },
    });
    expect(cancelled.statusCode).toBe(200);
    const afterCancel = await waitForJob(cancelSetup.app, cancelSetup.token, started.json().id as string);
    expect(afterCancel.status).toBe('cancelled');

    const timeoutSetup = await setup({ jobDelayMs: 40, jobTimeoutMs: 10 });
    const timed = await timeoutSetup.app.inject({
      method: 'POST',
      url: '/relief/jobs',
      headers: { authorization: `Bearer ${timeoutSetup.token}` },
      payload: {
        schema_version: 1,
        filename: 'tahta.jpg',
        mime: 'image/jpeg',
        contentBase64: variedJpeg(),
      },
    });
    const afterTimeout = await waitForJob(timeoutSetup.app, timeoutSetup.token, timed.json().id as string);
    expect(afterTimeout.status).toBe('timeout');
  });

  it('kota dolunca işi kuyruğa almaz', async () => {
    const { app, token } = await setup({ dailyLimit: 1 });
    const first = await app.inject({
      method: 'POST',
      url: '/relief/jobs',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: 1,
        filename: 'tahta.jpg',
        mime: 'image/jpeg',
        contentBase64: variedJpeg(),
      },
    });
    expect(first.statusCode).toBe(202);
    const second = await app.inject({
      method: 'POST',
      url: '/relief/jobs',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: 1,
        filename: 'tahta2.jpg',
        mime: 'image/jpeg',
        contentBase64: variedJpeg(),
      },
    });
    expect(second.statusCode).toBe(429);
  });

  it('PII içeren OCR metnini reddeder ve maliyet tavanını uygular', async () => {
    const pii = await setup({ ocrText: 'Hasta adı Ayşe protokol 12345' });
    const started = await pii.app.inject({
      method: 'POST',
      url: '/relief/jobs',
      headers: { authorization: `Bearer ${pii.token}` },
      payload: {
        schema_version: 1,
        filename: 'tahta.jpg',
        mime: 'image/jpeg',
        contentBase64: variedJpeg(),
      },
    });
    const done = await waitForJob(pii.app, pii.token, started.json().id as string);
    expect(done.status).toBe('failed');
    expect(done.reason).toBe('pii');

    const capped = await setup({ jobCostUsd: 0.2, jobMaxUsd: 0.05 });
    const blocked = await capped.app.inject({
      method: 'POST',
      url: '/relief/jobs',
      headers: { authorization: `Bearer ${capped.token}` },
      payload: {
        schema_version: 1,
        filename: 'tahta.jpg',
        mime: 'image/jpeg',
        contentBase64: variedJpeg(),
      },
    });
    expect(blocked.statusCode).toBe(402);
  });
});
