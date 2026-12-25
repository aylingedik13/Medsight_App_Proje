import cookie from '@fastify/cookie';
import Fastify, { type FastifyInstance } from 'fastify';
import {
  checkHealth,
  parseVersionedRecord,
  RecordRejectedError,
  type HealthDeps,
} from '@medsight/shared';
import { createMemoryStore } from './identity/memory-store.ts';
import { registerAuthRoutes } from './identity/routes.ts';
import { createIdentityService, type IdentityService } from './identity/service.ts';
import { createMockSmsAdapter } from './identity/sms.ts';

export type AppDeps = HealthDeps & {
  identity?: IdentityService;
  authSecret?: string;
};

export async function buildApp(deps: AppDeps): Promise<FastifyInstance> {
  const app = Fastify({ logger: false });
  if (deps.authSecret) {
    await app.register(cookie, { secret: deps.authSecret });
  } else {
    await app.register(cookie);
  }
  const identity = deps.identity ?? createIdentityService(createMemoryStore(), createMockSmsAdapter());
  await registerAuthRoutes(app, identity);

  app.get('/health', async (_request, reply) => {
    const result = await checkHealth(deps);
    return reply.code(result.httpStatus).send(result.body);
  });

  app.post('/records/:kind', async (request, reply) => {
    try {
      const params = request.params as { kind: string };
      const record = parseVersionedRecord(params.kind, request.body);
      return reply.code(201).send(record);
    } catch (error) {
      if (error instanceof RecordRejectedError) {
        return reply.code(400).send({
          error: error.message,
          issues: error.issues,
        });
      }
      throw error;
    }
  });

  return app;
}
