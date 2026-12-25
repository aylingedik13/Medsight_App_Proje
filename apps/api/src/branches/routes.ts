import type { FastifyInstance, FastifyRequest } from 'fastify';
import { ZodError } from 'zod';
import { AuthError } from '../identity/service.ts';
import type { BranchService } from './service.ts';

function bearer(request: FastifyRequest): string | undefined {
  const header = request.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    return header.slice(7);
  }
  return request.cookies?.medsight_access;
}

function sendError(error: unknown): { status: number; body: { error: string } } {
  if (error instanceof AuthError) {
    return { status: error.status, body: { error: error.message } };
  }
  if (error instanceof ZodError) {
    return { status: 400, body: { error: 'Girdi doğrulanamadı' } };
  }
  throw error;
}

export async function registerBranchRoutes(app: FastifyInstance, branches: BranchService) {
  app.get('/branches', async (request, reply) => {
    try {
      const query = request.query as { all?: string };
      const includeInactive = query.all === '1';
      if (includeInactive) {
        const token = bearer(request);
        branches.listSuggestions(token);
      }
      return branches.list(includeInactive);
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/branches/suggest', async (request, reply) => {
    try {
      return reply.code(201).send(branches.suggest(bearer(request), request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/branches/suggestions', async (request, reply) => {
    try {
      return branches.listSuggestions(bearer(request));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/branches/suggestions/review', async (request, reply) => {
    try {
      return branches.reviewSuggestion(bearer(request), request.body);
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.patch('/branches/:id', async (request, reply) => {
    try {
      const params = request.params as { id: string };
      return branches.updateBranch(bearer(request), params.id, request.body);
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });
}
