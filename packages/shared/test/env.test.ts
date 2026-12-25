import { describe, expect, it } from 'vitest';
import { EnvValidationError, loadEnv } from '../src/env.ts';

const validEnv = {
  NODE_ENV: 'test',
  APP_ENV: 'development',
  DATABASE_URL: 'postgresql://medsight:medsight@localhost:5432/medsight',
  REDIS_URL: 'redis://localhost:6379',
  API_HOST: '127.0.0.1',
  API_PORT: '3001',
  LLM_API_KEY_DEV: 'dev-key',
  LLM_API_KEY_PROD: 'prod-key',
  DEV_MONTHLY_SPEND_CAP_USD: '5',
  PROD_MONTHLY_SPEND_CAP_USD: '50',
  PAID_FEATURES_ENABLED: 'false',
  AUTH_SECRET: 'test-auth-secret!',
  IDENTITY_STORE: 'memory',
  SMS_PROVIDER: 'mock',
};

describe('loadEnv', () => {
  it('geçerli ortamı kabul eder', () => {
    const env = loadEnv(validEnv);
    expect(env.API_PORT).toBe(3001);
    expect(env.PAID_FEATURES_ENABLED).toBe(false);
  });

  it('eksik ortam değişkeninde açık hata verir', () => {
    expect(() => loadEnv({})).toThrow(EnvValidationError);
    expect(() => loadEnv({})).toThrow(/Eksik veya geçersiz ortam değişkeni/);
  });

  it('aynı geliştirme ve üretim anahtarını reddeder', () => {
    expect(() =>
      loadEnv({
        ...validEnv,
        LLM_API_KEY_DEV: 'same',
        LLM_API_KEY_PROD: 'same',
      }),
    ).toThrow(/ayrı olmalıdır/);
  });
});
