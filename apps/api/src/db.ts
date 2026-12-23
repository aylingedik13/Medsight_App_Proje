import pg from 'pg';
import { Redis } from 'ioredis';

export function createDatabasePool(databaseUrl: string): pg.Pool {
  return new pg.Pool({ connectionString: databaseUrl, max: 4 });
}

export function createRedis(redisUrl: string): Redis {
  const redis = new Redis(redisUrl, {
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
    lazyConnect: true,
    retryStrategy: () => null,
  });
  redis.on('error', () => {
    // Health checks surface Redis downtime as 503; connection errors stay out of logs.
  });
  return redis;
}

export async function pingDatabase(pool: pg.Pool): Promise<boolean> {
  const result = await pool.query('SELECT 1 AS ok');
  return result.rows[0]?.ok === 1;
}

export async function pingRedis(redis: Redis): Promise<boolean> {
  if (redis.status === 'wait') {
    await redis.connect();
  }
  const pong = await redis.ping();
  return pong === 'PONG';
}
