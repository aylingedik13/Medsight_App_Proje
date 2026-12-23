import Fastify, { type FastifyInstance } from 'fastify';
import {
  checkHealth,
  parseVersionedRecord,
  RecordRejectedError,
  type HealthDeps,
} from '@medsight/shared';

export type AppDeps = HealthDeps;

export async function buildApp(deps: AppDeps): Promise<FastifyInstance> {
  const app = Fastify({ logger: false });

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
