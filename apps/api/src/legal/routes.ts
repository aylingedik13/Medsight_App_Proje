import type { FastifyInstance, FastifyRequest } from 'fastify';
import { ZodError } from 'zod';
import { AuthError } from '../identity/service.ts';
import type { LegalService } from './service.ts';

function bearer(request: FastifyRequest): string | undefined {
  const header = request.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    return header.slice(7);
  }
  return request.cookies?.medsight_access;
}

function localeOf(request: FastifyRequest): 'tr' | 'en' {
  const raw = request.headers['accept-language'];
  return typeof raw === 'string' && raw.toLowerCase().startsWith('en') ? 'en' : 'tr';
}

export async function registerLegalRoutes(app: FastifyInstance, legal: LegalService) {
  app.get('/legal', async (request) => legal.status(bearer(request), localeOf(request)));

  app.post('/legal/consent', async (request, reply) => {
    try {
      return legal.accept(bearer(request), request.body, localeOf(request));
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
