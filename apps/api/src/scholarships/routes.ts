import type { FastifyInstance, FastifyRequest } from 'fastify';
import { ZodError } from 'zod';
import { AuthError } from '../identity/service.ts';
import type { ScholarshipService } from './service.ts';

function bearer(request: FastifyRequest): string | undefined {
  const header = request.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    return header.slice(7);
  }
  return request.cookies?.medsight_access;
}

export async function registerScholarshipRoutes(app: FastifyInstance, scholarships: ScholarshipService) {
  app.get('/scholarship-providers', async (request, reply) => {
    try {
      return reply.send(scholarships.list(bearer(request), request.query));
    } catch (error) {
      if (error instanceof AuthError) {
        return reply.code(error.status).send({ error: error.message });
      }
      if (error instanceof ZodError) {
        return reply.code(400).send({ error: 'Girdi doğrulanamadı' });
      }
      throw error;
    }
  });
}
