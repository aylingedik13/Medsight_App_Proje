import type { FastifyInstance, FastifyRequest } from 'fastify';
import { ZodError } from 'zod';
import { AuthError } from '../identity/service.ts';
import { StudyError, type StudyService } from './service.ts';

function bearer(request: FastifyRequest): string | undefined {
  const header = request.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    return header.slice(7);
  }
  return request.cookies?.medsight_access;
}

function sendError(error: unknown): { status: number; body: { error: string } } {
  if (error instanceof AuthError || error instanceof StudyError) {
    return { status: error.status, body: { error: error.message } };
  }
  if (error instanceof ZodError) {
    return { status: 400, body: { error: 'Girdi doğrulanamadı' } };
  }
  throw error;
}

export async function registerStudyRoutes(app: FastifyInstance, study: StudyService) {
  app.post('/study/jobs', async (request, reply) => {
    try {
      return reply.code(202).send(study.startJob(bearer(request), request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/study/jobs/:id', async (request, reply) => {
    try {
      const params = request.params as { id: string };
      return reply.send(study.getJob(bearer(request), params.id));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/study/jobs/:id/cancel', async (request, reply) => {
    try {
      const params = request.params as { id: string };
      return reply.send(study.cancelJob(bearer(request), params.id));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/study/summaries', async (request, reply) => {
    try {
      return reply.send(study.listSummaries(bearer(request)));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/study/summaries/:id', async (request, reply) => {
    try {
      const params = request.params as { id: string };
      return reply.send(study.getSummary(bearer(request), params.id));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/study/cards', async (request, reply) => {
    try {
      return reply.send(study.listCards(bearer(request)));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/study/review-today', async (request, reply) => {
    try {
      return reply.send(study.reviewToday(bearer(request)));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/study/reminder', async (request, reply) => {
    try {
      return reply.send(study.setReminder(bearer(request), request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/study/cards/:id/review', async (request, reply) => {
    try {
      const params = request.params as { id: string };
      return reply.send(study.reviewCard(bearer(request), params.id, request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/study/quiz', async (request, reply) => {
    try {
      return reply.send(study.quiz(bearer(request), request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/study/term', async (request, reply) => {
    try {
      return reply.send(study.explainTerm(bearer(request), request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });
}
