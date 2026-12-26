import type { FastifyInstance, FastifyRequest } from 'fastify';
import { ZodError } from 'zod';
import { AuthError } from '../identity/service.ts';
import { CaseError, type CaseService } from './service.ts';

function bearer(request: FastifyRequest): string | undefined {
  const header = request.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    return header.slice(7);
  }
  return request.cookies?.medsight_access;
}

function sendError(error: unknown): { status: number; body: { error: string } } {
  if (error instanceof AuthError || error instanceof CaseError) {
    return { status: error.status, body: { error: error.message } };
  }
  if (error instanceof ZodError) {
    return { status: 400, body: { error: 'Girdi doğrulanamadı' } };
  }
  throw error;
}

export async function registerCaseRoutes(app: FastifyInstance, cases: CaseService) {
  app.get('/cases', async (request, reply) => {
    try {
      return reply.send(cases.listApproved(bearer(request)));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/cases/resume', async (request, reply) => {
    try {
      return reply.send(cases.resumeOpen(bearer(request)));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/cases/summary', async (request, reply) => {
    try {
      return reply.send(cases.dailySummary(bearer(request)));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/cases/templates', async (request, reply) => {
    try {
      return reply.send(cases.templates(bearer(request)));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/cases/:id', async (request, reply) => {
    try {
      const params = request.params as { id: string };
      return reply.send(cases.getApproved(bearer(request), params.id));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/cases/:id/sessions', async (request, reply) => {
    try {
      const params = request.params as { id: string };
      return reply.code(201).send(cases.startOrResume(bearer(request), params.id));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/cases/sessions/:id/answer', async (request, reply) => {
    try {
      const params = request.params as { id: string };
      return reply.send(cases.answer(bearer(request), params.id, request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/cases/sessions/:id/rate', async (request, reply) => {
    try {
      const params = request.params as { id: string };
      return reply.send(cases.rate(bearer(request), params.id, request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/cases/:id/share', async (request, reply) => {
    try {
      const params = request.params as { id: string };
      return reply.send(cases.share(bearer(request), params.id, request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/cases/:id/comments', async (request, reply) => {
    try {
      const params = request.params as { id: string };
      const query = request.query as { tag?: string };
      return reply.send(cases.listComments(bearer(request), params.id, query.tag));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/cases/:id/comments', async (request, reply) => {
    try {
      const params = request.params as { id: string };
      return reply.code(201).send(cases.addComment(bearer(request), params.id, request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/cases/drafts', async (request, reply) => {
    try {
      return reply.code(201).send(cases.createDraft(bearer(request), request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/cases/:id/approve', async (request, reply) => {
    try {
      const params = request.params as { id: string };
      return reply.send(cases.approve(bearer(request), params.id, request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });
}
