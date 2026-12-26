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

  it('kimlik deposu belirtilmezse postgres kullanır', () => {
    const withoutStore = {
      NODE_ENV: validEnv.NODE_ENV,
      APP_ENV: validEnv.APP_ENV,
      DATABASE_URL: validEnv.DATABASE_URL,
      REDIS_URL: validEnv.REDIS_URL,
      API_HOST: validEnv.API_HOST,
      API_PORT: validEnv.API_PORT,
      LLM_API_KEY_DEV: validEnv.LLM_API_KEY_DEV,
      LLM_API_KEY_PROD: validEnv.LLM_API_KEY_PROD,
      DEV_MONTHLY_SPEND_CAP_USD: validEnv.DEV_MONTHLY_SPEND_CAP_USD,
      PROD_MONTHLY_SPEND_CAP_USD: validEnv.PROD_MONTHLY_SPEND_CAP_USD,
      PAID_FEATURES_ENABLED: validEnv.PAID_FEATURES_ENABLED,
      AUTH_SECRET: validEnv.AUTH_SECRET,
      SMS_PROVIDER: validEnv.SMS_PROVIDER,
    };
    const env = loadEnv(withoutStore);
    expect(env.IDENTITY_STORE).toBe('postgres');
    expect(env.ADMIN_EMAIL).toBeUndefined();
  });

  it('geçersiz yönetici e-postasını reddeder ve değeri yazmaz', () => {
    expect(() => loadEnv({ ...validEnv, ADMIN_EMAIL: 'not-an-email' })).toThrow(/ADMIN_EMAIL/);
    try {
      loadEnv({ ...validEnv, ADMIN_EMAIL: 'not-an-email' });
    } catch (error) {
      expect(String(error)).not.toContain('not-an-email');
    }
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
