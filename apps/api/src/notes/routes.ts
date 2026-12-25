import type { FastifyInstance, FastifyRequest } from 'fastify';
import { ZodError } from 'zod';
import { AuthError } from '../identity/service.ts';
import type { NotesService } from './service.ts';

function bearer(request: FastifyRequest): string | undefined {
  const header = request.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    return header.slice(7);
  }
  return request.cookies?.medsight_access;
}

export async function registerNotesRoutes(app: FastifyInstance, notes: NotesService) {
  app.get('/notes', async (request, reply) => {
    try {
      return reply.send({ schema_version: 2, notes: notes.list(bearer(request)) });
    } catch (error) {
      if (error instanceof AuthError) {
        return reply.code(error.status).send({ error: error.message });
      }
      throw error;
    }
  });

  app.post('/notes/sync', async (request, reply) => {
    try {
      const result = notes.sync(bearer(request), request.body);
      return reply.send({ schema_version: 2, ...result });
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
