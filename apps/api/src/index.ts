import { loadEnv, EnvValidationError } from '@medsight/shared';
import { buildApp } from './app.ts';
import { createDatabasePool, createRedis, pingDatabase, pingRedis } from './db.ts';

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
  const app = await buildApp({
    pingDatabase: () => pingDatabase(pool),
    pingRedis: () => pingRedis(redis),
  });

  const shutdown = async () => {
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
