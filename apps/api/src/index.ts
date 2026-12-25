import { loadEnv, EnvValidationError } from '@medsight/shared';
import { buildApp } from './app.ts';
import { createDatabasePool, createRedis, pingDatabase, pingRedis } from './db.ts';
import { createMemoryStore } from './identity/memory-store.ts';
import { createIdentityService } from './identity/service.ts';
import { createMockSmsAdapter } from './identity/sms.ts';
import { createMemoryAuditLog } from './privacy/audit.ts';
import { createCostService } from './privacy/cost-service.ts';
import { createNotesMemoryStore } from './notes/memory-store.ts';
import { createNotesService } from './notes/service.ts';
import { createMockLlmAdapter } from './sigi/llm.ts';
import { createSigiService } from './sigi/service.ts';

async function main(): Promise<void> {
  let env;
  try {
    env = loadEnv(process.env);
  } catch (error) {
    const message = error instanceof EnvValidationError ? error.message : 'Ortam doğrulanamadı';
    console.error(message);
    process.exit(1);
  }

  if (env.IDENTITY_STORE === 'postgres') {
    console.error('IDENTITY_STORE=postgres bu ortamda henüz bağlı değil; memory kullanın.');
    process.exit(1);
  }

  const pool = createDatabasePool(env.DATABASE_URL);
  const redis = createRedis(env.REDIS_URL);
  const cost = createCostService({
    appEnv: env.APP_ENV,
    paidFeaturesEnabled: env.PAID_FEATURES_ENABLED,
    capUsd: env.APP_ENV === 'development' ? env.DEV_MONTHLY_SPEND_CAP_USD : env.PROD_MONTHLY_SPEND_CAP_USD,
  });
  const notesStore = createNotesMemoryStore();
  const purgePersonal: { run?: (userId: string) => void } = {};
  const identity = createIdentityService(createMemoryStore(), createMockSmsAdapter(), Date.now, {
    beforeSms: async (phone) => {
      await cost.runPaidCall({
        userId: `sms:${phone}`,
        actorPseudonym: phone.slice(-4),
        kind: 'sms',
        amountUsd: 0,
        allowWhenPaidDisabled: true,
        execute: async () => undefined,
      });
    },
    onAnonymized: (userId) => {
      notesStore.deleteByOwner(userId);
      purgePersonal.run?.(userId);
    },
  });
  const notes = createNotesService(notesStore, identity);
  const audit = createMemoryAuditLog();
  const sigi = createSigiService({
    identity,
    cost,
    llm: createMockLlmAdapter(),
    dailyLimit: env.SIGI_DAILY_LIMIT,
    adminPoolUpload: env.SIGI_ADMIN_POOL_UPLOAD,
    audit,
  });
  purgePersonal.run = (userId) => {
    sigi.deletePersonalByOwner(userId);
  };
  const app = await buildApp({
    pingDatabase: () => pingDatabase(pool),
    pingRedis: () => pingRedis(redis),
    identity,
    notes,
    sigi,
    audit,
    authSecret: env.AUTH_SECRET,
    cost,
    paidFeaturesEnabled: env.PAID_FEATURES_ENABLED,
    capUsd: env.APP_ENV === 'development' ? env.DEV_MONTHLY_SPEND_CAP_USD : env.PROD_MONTHLY_SPEND_CAP_USD,
    sigiDailyLimit: env.SIGI_DAILY_LIMIT,
    sigiAdminPoolUpload: env.SIGI_ADMIN_POOL_UPLOAD,
  });
  const anonymizeTimer = setInterval(() => {
    void identity.anonymizeDueAccounts();
  }, 60_000);
  const sigiHourly = setInterval(() => {
    sigi.hourlyCheck();
  }, 60 * 60 * 1000);

  const shutdown = async () => {
    clearInterval(anonymizeTimer);
    clearInterval(sigiHourly);
    await app.close();
    await pool.end();
    redis.disconnect();
  };

  process.on('SIGINT', () => {
    void shutdown().then(() => process.exit(0));
  });
  process.on('SIGTERM', () => {
    void shutdown().then(() => process.exit(0));
  });

  await app.listen({ host: env.API_HOST, port: env.API_PORT });
}

void main();
