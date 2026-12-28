import { billingConfigFromValues, loadEnv, EnvValidationError } from '@medsight/shared';
import { buildApp } from './app.ts';
import { createDatabasePool, createRedis, pingDatabase, pingRedis } from './db.ts';
import { createMemoryStore, type IdentityStore } from './identity/memory-store.ts';
import {
  createPostgresStore,
  type PersistentIdentityStore,
} from './identity/postgres-store.ts';
import { createIdentityService } from './identity/service.ts';
import { createMockSmsAdapter } from './identity/sms.ts';
import { createMemoryAuditLog } from './privacy/audit.ts';
import { createCostService } from './privacy/cost-service.ts';
import { createNotesMemoryStore } from './notes/memory-store.ts';
import { createNotesService } from './notes/service.ts';
import { createMockLlmAdapter } from './sigi/llm.ts';
import { createSigiService } from './sigi/service.ts';
import { createStudyService } from './study/service.ts';
import { createPostgresOpportunityScanStore } from './opportunity-scan/postgres-store.ts';
import { createPostgresDmStore } from './dm/postgres-store.ts';
import { createMemoryOpportunityScanStore } from './opportunity-scan/store.ts';

function isPersistentStore(store: IdentityStore | PersistentIdentityStore): store is PersistentIdentityStore {
  return 'flush' in store;
}

async function main(): Promise<void> {
  let env;
  try {
    env = loadEnv(process.env);
  } catch (error) {
    const message = error instanceof EnvValidationError ? error.message : 'Ortam doğrulanamadı';
    console.error(message);
    process.exit(1);
  }

  const pool = createDatabasePool(env.DATABASE_URL);
  const redis = createRedis(env.REDIS_URL);
  const identityStore: IdentityStore | PersistentIdentityStore =
    env.IDENTITY_STORE === 'postgres' ? await createPostgresStore(pool) : createMemoryStore();
  const billingConfig = billingConfigFromValues({
    proMonthlyPriceUsd: env.PRO_MONTHLY_PRICE_USD,
    storeCommissionRate: env.STORE_COMMISSION_RATE,
    marginRate: env.PRICE_MARGIN_RATE,
    freeDaily: env.FREE_DAILY_QUOTA ?? env.USER_DAILY_PAID_QUOTA,
    freeMonthly: env.FREE_MONTHLY_QUOTA ?? env.USER_MONTHLY_PAID_QUOTA,
    proDaily: env.PRO_DAILY_QUOTA,
    proMonthly: env.PRO_MONTHLY_QUOTA,
  });
  const cost = createCostService({
    appEnv: env.APP_ENV,
    paidFeaturesEnabled: env.PAID_FEATURES_ENABLED,
    capUsd: env.APP_ENV === 'development' ? env.DEV_MONTHLY_SPEND_CAP_USD : env.PROD_MONTHLY_SPEND_CAP_USD,
    quota: billingConfig.quota,
  });
  const notesStore = createNotesMemoryStore();
  const purgePersonal: { run?: (userId: string) => void | Promise<void> } = {};
  const audit = createMemoryAuditLog();
  const identity = createIdentityService(identityStore, createMockSmsAdapter(), Date.now, {
    adminEmail: env.ADMIN_EMAIL,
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
    onAnonymized: async (userId) => {
      notesStore.deleteByOwner(userId);
      await purgePersonal.run?.(userId);
    },
    onTotpFailure: (event) => {
      audit.append({
        actorPseudonym: event.actorPseudonym,
        action: 'totp_enable',
        detail: `reason=${event.reason}`,
      });
    },
  });
  identity.syncOwnerAdmin();
  const notes = createNotesService(notesStore, identity);
  const sigi = createSigiService({
    identity,
    cost,
    llm: createMockLlmAdapter(),
    dailyLimit: env.SIGI_DAILY_LIMIT,
    adminPoolUpload: env.SIGI_ADMIN_POOL_UPLOAD,
    webSearchEnabled: env.WEB_SEARCH_ENABLED,
    searchFreeDaily: env.SEARCH_FREE_WEB_DAILY,
    searchProDaily: env.SEARCH_PRO_WEB_DAILY,
    audit,
  });
  const study = createStudyService({ identity, cost });
  purgePersonal.run = (userId) => {
    sigi.deletePersonalByOwner(userId);
    study.deleteByOwner(userId);
  };
  const app = await buildApp({
    pingDatabase: () => pingDatabase(pool),
    pingRedis: () => pingRedis(redis),
    identity,
    notes,
    sigi,
    study,
    audit,
    authSecret: env.AUTH_SECRET,
    cost,
    paidFeaturesEnabled: env.PAID_FEATURES_ENABLED,
    capUsd: env.APP_ENV === 'development' ? env.DEV_MONTHLY_SPEND_CAP_USD : env.PROD_MONTHLY_SPEND_CAP_USD,
    sigiDailyLimit: env.SIGI_DAILY_LIMIT,
    sigiAdminPoolUpload: env.SIGI_ADMIN_POOL_UPLOAD,
    marketplacePhotosEnabled: env.MARKETPLACE_PHOTOS_ENABLED,
    messagesMediaEnabled: env.MESSAGES_MEDIA_ENABLED,
    appEnv: env.APP_ENV,
    billingConfig,
    opportunityScanStore:
      env.IDENTITY_STORE === 'postgres'
        ? await createPostgresOpportunityScanStore(pool)
        : createMemoryOpportunityScanStore(),
    ...(env.IDENTITY_STORE === 'postgres' ? { dmStore: await createPostgresDmStore(pool) } : {}),
    opportunityScanPerDay:
      env.OPPORTUNITY_SCAN_PER_DAY === 1 || env.OPPORTUNITY_SCAN_PER_DAY === 24 ? env.OPPORTUNITY_SCAN_PER_DAY : 2,
    ...(env.OPPORTUNITY_SCAN_DAILY_CAP_USD !== undefined
      ? { opportunityScanDailyCapUsd: env.OPPORTUNITY_SCAN_DAILY_CAP_USD }
      : {}),
    ...(env.OPPORTUNITY_SCAN_MONTHLY_CAP_USD !== undefined
      ? { opportunityScanMonthlyCapUsd: env.OPPORTUNITY_SCAN_MONTHLY_CAP_USD }
      : {}),
  });
  if (isPersistentStore(identityStore)) {
    app.addHook('onSend', async () => {
      await identityStore.flush();
    });
    await identityStore.flush();
  }
  const anonymizeTimer = setInterval(() => {
    void identity.anonymizeDueAccounts();
  }, 60_000);
  const sigiHourly = setInterval(() => {
    sigi.hourlyCheck();
  }, 60 * 60 * 1000);

  const shutdown = async () => {
    clearInterval(anonymizeTimer);
    clearInterval(sigiHourly);
    if (isPersistentStore(identityStore)) {
      await identityStore.flush();
    }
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
