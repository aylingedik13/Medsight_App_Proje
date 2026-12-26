import type { FastifyInstance, FastifyRequest } from 'fastify';
import { ZodError } from 'zod';
import { AuthError } from '../identity/service.ts';
import { StaffError, type StaffService } from './service.ts';

function bearer(request: FastifyRequest): string | undefined {
  const header = request.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    return header.slice(7);
  }
  return request.cookies?.medsight_access;
}

function sendError(error: unknown): { status: number; body: { error: string; categories?: string[] } } {
  if (error instanceof StaffError) {
    return { status: error.status, body: { error: error.message, categories: error.categories } };
  }
  if (error instanceof AuthError) {
    return { status: error.status, body: { error: error.message } };
  }
  if (error instanceof ZodError) {
    return { status: 400, body: { error: 'Girdi doğrulanamadı' } };
  }
  throw error;
}

export async function registerStaffRoutes(app: FastifyInstance, staff: StaffService) {
  app.get('/staff/guides', async (request, reply) => {
    try {
      const query = request.query as { q?: string };
      return reply.send(staff.listGuides(bearer(request), query.q));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/staff/guides/:id', async (request, reply) => {
    try {
      const params = request.params as { id: string };
      return reply.send(staff.getGuide(bearer(request), params.id));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/staff/handover', async (request, reply) => {
    try {
      return reply.send(staff.listHandover(bearer(request)));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/staff/handover', async (request, reply) => {
    try {
      return reply.code(201).send(staff.addHandover(bearer(request), request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.patch('/staff/handover/:id', async (request, reply) => {
    try {
      const params = request.params as { id: string };
      return reply.send(staff.toggleHandover(bearer(request), params.id, request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/staff/colleagues', async (request, reply) => {
    try {
      return reply.send(staff.listColleagues(bearer(request)));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/staff/colleagues', async (request, reply) => {
    try {
      return reply.code(201).send(staff.addColleague(bearer(request), request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/staff/agenda', async (request, reply) => {
    try {
      return reply.send(staff.listAgenda(bearer(request)));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/staff/agenda/:id/follow', async (request, reply) => {
    try {
      const params = request.params as { id: string };
      const body = request.body as { follow?: boolean };
      return reply.send(staff.followAgenda(bearer(request), params.id, body.follow !== false));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/staff/culture', async (request, reply) => {
    try {
      const query = request.query as { region?: string };
      return reply.send(staff.listCulture(bearer(request), query.region));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/staff/pronounce', async (request, reply) => {
    try {
      return reply.send(staff.pronounce(bearer(request), request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });
}
