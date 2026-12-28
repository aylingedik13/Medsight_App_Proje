import type { FastifyInstance, FastifyRequest } from 'fastify';
import { ZodError } from 'zod';
import { AuthError } from '../identity/service.ts';
import { DmError, type DmService } from './service.ts';

function bearer(request: FastifyRequest): string | undefined {
  const header = request.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    return header.slice(7);
  }
  return request.cookies?.medsight_access;
}

function sendError(error: unknown): { status: number; body: Record<string, unknown> } {
  if (error instanceof AuthError || error instanceof DmError) {
    return { status: error.status, body: { error: error.message } };
  }
  if (error instanceof ZodError) {
    return { status: 400, body: { error: 'Girdi doğrulanamadı' } };
  }
  throw error;
}

export async function registerDmRoutes(app: FastifyInstance, dm: DmService) {
  app.get('/dm/access', async (request, reply) => {
    try {
      return reply.send(await dm.access(bearer(request)));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/dm/inbox', async (request, reply) => {
    try {
      const query = request.query as { q?: string; cursor?: string };
      return reply.send(await dm.inbox(bearer(request), query));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/dm/requests', async (request, reply) => {
    try {
      return reply.send(await dm.requests(bearer(request)));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/dm/open', async (request, reply) => {
    try {
      return reply.code(201).send(await dm.open(bearer(request), request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/dm/threads/:id', async (request, reply) => {
    try {
      const params = request.params as { id: string };
      return reply.send(await dm.thread(bearer(request), params.id));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/dm/threads/:id/messages', async (request, reply) => {
    try {
      const params = request.params as { id: string };
      return reply.code(201).send(await dm.send(bearer(request), params.id, request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/dm/threads/:id/accept', async (request, reply) => {
    try {
      const params = request.params as { id: string };
      return reply.send(await dm.accept(bearer(request), params.id));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.delete('/dm/threads/:id/request', async (request, reply) => {
    try {
      const params = request.params as { id: string };
      return reply.send(await dm.removeRequest(bearer(request), params.id));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/dm/threads/:id/read', async (request, reply) => {
    try {
      const params = request.params as { id: string };
      return reply.send(await dm.markRead(bearer(request), params.id));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/dm/threads/:id/typing', async (request, reply) => {
    try {
      const params = request.params as { id: string };
      return reply.send(await dm.setTyping(bearer(request), params.id));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/dm/threads/:id/mute', async (request, reply) => {
    try {
      const params = request.params as { id: string };
      const body = request.body as { muted?: boolean };
      return reply.send(await dm.muteThread(bearer(request), params.id, body.muted !== false));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.delete('/dm/messages/:id', async (request, reply) => {
    try {
      const params = request.params as { id: string };
      return reply.send(await dm.deleteMessage(bearer(request), params.id));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/dm/block', async (request, reply) => {
    try {
      return reply.send(await dm.blockUser(bearer(request), request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/dm/blocks', async (request, reply) => {
    try {
      return reply.send(await dm.listBlocked(bearer(request)));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/dm/unblock', async (request, reply) => {
    try {
      return reply.send(await dm.unblockUser(bearer(request), request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/dm/restrict', async (request, reply) => {
    try {
      return reply.send(await dm.restrictUser(bearer(request), request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/dm/report', async (request, reply) => {
    try {
      return reply.send(await dm.report(bearer(request), request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/dm/settings', async (request, reply) => {
    try {
      return reply.send(await dm.getSettings(bearer(request)));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.put('/dm/settings', async (request, reply) => {
    try {
      return reply.send(await dm.putSettings(bearer(request), request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/dm/media', { bodyLimit: 12_000_000 }, async (request, reply) => {
    try {
      return reply.code(201).send(await dm.uploadMedia(bearer(request), request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/dm/media/:id', async (request, reply) => {
    try {
      const params = request.params as { id: string };
      return reply.send(await dm.getMedia(bearer(request), params.id));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/dm/threads/:id/cards', async (request, reply) => {
    try {
      const params = request.params as { id: string };
      return reply.code(201).send(await dm.sendCard(bearer(request), params.id, request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/admin/dm/reports', async (request, reply) => {
    try {
      return reply.send(await dm.adminListReports(bearer(request)));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/admin/dm/reports/:id', async (request, reply) => {
    try {
      const params = request.params as { id: string };
      return reply.send(await dm.adminGetReport(bearer(request), params.id));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/admin/dm/restrict', async (request, reply) => {
    try {
      return reply.send(await dm.adminRestrict(bearer(request), request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });
}
