import { z } from 'zod';

export const healthResponseSchema = z.object({
  status: z.enum(['ok', 'degraded']),
  database: z.enum(['up', 'down']),
  redis: z.enum(['up', 'down']),
});

export type HealthResponse = z.infer<typeof healthResponseSchema>;

export type HealthDeps = {
  pingDatabase: () => Promise<boolean>;
  pingRedis: () => Promise<boolean>;
};

export async function checkHealth(deps: HealthDeps): Promise<{
  httpStatus: 200 | 503;
  body: HealthResponse;
}> {
  const [databaseUp, redisUp] = await Promise.all([
    safePing(deps.pingDatabase),
    safePing(deps.pingRedis),
  ]);

  const healthy = databaseUp && redisUp;
  return {
    httpStatus: healthy ? 200 : 503,
    body: {
      status: healthy ? 'ok' : 'degraded',
      database: databaseUp ? 'up' : 'down',
      redis: redisUp ? 'up' : 'down',
    },
  };
}

async function safePing(ping: () => Promise<boolean>): Promise<boolean> {
  try {
    return await ping();
  } catch {
    return false;
  }
}
