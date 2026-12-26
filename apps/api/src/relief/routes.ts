import type { FastifyInstance, FastifyRequest } from 'fastify';
import { ZodError } from 'zod';
import { AuthError } from '../identity/service.ts';
import { ReliefError, type ReliefService } from './service.ts';

function bearer(request: FastifyRequest): string | undefined {
  const header = request.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    return header.slice(7);
  }
  return request.cookies?.medsight_access;
}

function sendError(error: unknown): { status: number; body: { error: string } } {
  if (error instanceof AuthError || error instanceof ReliefError) {
    return { status: error.status, body: { error: error.message } };
  }
  if (error instanceof ZodError) {
    return { status: 400, body: { error: 'Girdi doğrulanamadı' } };
  }
  throw error;
}

export async function registerReliefRoutes(app: FastifyInstance, relief: ReliefService) {
  app.post('/relief/jobs', async (request, reply) => {
    try {
      return reply.code(202).send(relief.startJob(bearer(request), request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/relief/jobs', async (request, reply) => {
    try {
      return reply.send(relief.listJobs(bearer(request)));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/relief/jobs/:id', async (request, reply) => {
    try {
      const params = request.params as { id: string };
      return reply.send(relief.getJob(bearer(request), params.id));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/relief/jobs/:id/cancel', async (request, reply) => {
    try {
      const params = request.params as { id: string };
      return reply.send(relief.cancelJob(bearer(request), params.id));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });
}
