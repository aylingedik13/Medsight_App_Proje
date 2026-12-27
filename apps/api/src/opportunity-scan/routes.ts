import type { FastifyInstance, FastifyRequest } from 'fastify';
import { ZodError } from 'zod';
import { AuthError } from '../identity/service.ts';
import { PaidCallError } from '../privacy/cost-service.ts';
import { OpportunityScanError, type OpportunityScanService } from './service.ts';

function bearer(request: FastifyRequest): string | undefined {
  const header = request.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    return header.slice(7);
  }
  return request.cookies?.medsight_access;
}

function sendError(error: unknown): { status: number; body: { error: string } } {
  if (error instanceof OpportunityScanError || error instanceof AuthError || error instanceof PaidCallError) {
    return { status: error.status, body: { error: error.message } };
  }
  if (error instanceof ZodError) {
    return { status: 400, body: { error: 'Girdi doğrulanamadı' } };
  }
  throw error;
}

export async function registerOpportunityScanRoutes(app: FastifyInstance, scan: OpportunityScanService) {
  app.get('/opportunity-scan/published', async (request, reply) => {
    try {
      return reply.send(await scan.listPublished(bearer(request), request.query));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/admin/opportunity-scan/candidates', async (request, reply) => {
    try {
      return reply.send(await scan.listCandidates(bearer(request)));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/admin/opportunity-scan/status', async (request, reply) => {
    try {
      return reply.send(await scan.status(bearer(request)));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.put('/admin/opportunity-scan/settings', async (request, reply) => {
    try {
      return reply.send(await scan.saveSettings(bearer(request), request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/admin/opportunity-scan/run', async (request, reply) => {
    try {
      return reply.send(await scan.runAdminScan(bearer(request)));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/admin/opportunity-scan/candidates/:id/review', async (request, reply) => {
    try {
      const params = request.params as { id: string };
      return reply.send(await scan.review(bearer(request), params.id, request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });
}
