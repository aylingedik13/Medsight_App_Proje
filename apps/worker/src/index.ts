import { Queue, Worker } from 'bullmq';
import { Redis } from 'ioredis';
import pg from 'pg';
import { EnvValidationError, loadEnv, paidFeaturesAllowed } from '@medsight/shared';
import { canRunJob, HEALTH_QUEUE } from './queue.ts';
import { runPoolQualityJob } from './sigi-hourly.ts';
import { runRadarHourlyScan } from './radar-hourly.ts';
import { readOpportunityScanPool } from './opportunity-scan.ts';

async function main(): Promise<void> {
  let env;
  try {
    env = loadEnv(process.env);
  } catch (error) {
    const message = error instanceof EnvValidationError ? error.message : 'Ortam doğrulanamadı';
    console.error(message);
    process.exit(1);
  }

  const connection = new Redis(env.REDIS_URL, { maxRetriesPerRequest: null });
  const queue = new Queue(HEALTH_QUEUE, { connection });
  const pool = new pg.Pool({ connectionString: env.DATABASE_URL, max: 2 });
  const paidEnabled = paidFeaturesAllowed({
    paidFeaturesEnabled: env.PAID_FEATURES_ENABLED,
    spentUsd: 0,
    capUsd: env.APP_ENV === 'development' ? env.DEV_MONTHLY_SPEND_CAP_USD : env.PROD_MONTHLY_SPEND_CAP_USD,
  });

  const hourly = setInterval(() => {
    runPoolQualityJob([]);
    runRadarHourlyScan();
    void readOpportunityScanPool(pool);
  }, 60 * 60 * 1000);

  const worker = new Worker(
    HEALTH_QUEUE,
    async (job) => {
      const allowed = canRunJob({ name: job.name, paid: Boolean(job.data?.paid) }, paidEnabled);
      if (!allowed) {
        throw new Error('Ücretli iş kapalı');
      }
      return { ok: true };
    },
    { connection },
  );

  const shutdown = async () => {
    clearInterval(hourly);
    await worker.close();
    await queue.close();
    connection.disconnect();
    await pool.end();
  };

  process.on('SIGINT', () => {
    void shutdown().then(() => process.exit(0));
  });
  process.on('SIGTERM', () => {
    void shutdown().then(() => process.exit(0));
  });
}

void main();
