import type { FastifyInstance, FastifyRequest } from 'fastify';
import { ZodError } from 'zod';
import { AuthError } from '../identity/service.ts';
import { RadarError, type RadarService } from './service.ts';

function bearer(request: FastifyRequest): string | undefined {
  const header = request.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    return header.slice(7);
  }
  return request.cookies?.medsight_access;
}

function sendError(error: unknown): { status: number; body: { error: string } } {
  if (error instanceof RadarError || error instanceof AuthError) {
    return { status: error.status, body: { error: error.message } };
  }
  if (error instanceof ZodError) {
    return { status: 400, body: { error: 'Girdi doğrulanamadı' } };
  }
  throw error;
}

export async function registerRadarRoutes(app: FastifyInstance, radar: RadarService) {
  app.get('/news', async (request, reply) => {
    try {
      return reply.send(await radar.listNews(bearer(request), request.query));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/opportunities', async (request, reply) => {
    try {
      return reply.send(await radar.listOpportunities(bearer(request), request.query));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/radar/prefs', async (request, reply) => {
    try {
      return reply.send(radar.getPrefs(bearer(request)));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.put('/radar/prefs', async (request, reply) => {
    try {
      return reply.send(radar.savePrefs(bearer(request), request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/radar/notify', async (request, reply) => {
    try {
      return reply.send(radar.notify(bearer(request), request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/radar/notifications', async (request, reply) => {
    try {
      return reply.send(radar.listNotifications(bearer(request)));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/opportunities/:id/calendar', async (request, reply) => {
    try {
      const params = request.params as { id: string };
      return reply.send(radar.addCalendar(bearer(request), params.id, request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/radar/scan', async (request, reply) => {
    try {
      radar.getPrefs(bearer(request));
      return reply.send(await radar.scanHourly());
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });
}
