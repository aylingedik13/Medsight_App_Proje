import type { FastifyInstance, FastifyRequest } from 'fastify';
import { ZodError } from 'zod';
import { AuthError } from '../identity/service.ts';
import { PaidCallError } from '../privacy/cost-service.ts';
import { UploadError } from '../privacy/uploads.ts';
import { MarketError, type MarketService } from './service.ts';

function bearer(request: FastifyRequest): string | undefined {
  const header = request.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    return header.slice(7);
  }
  return request.cookies?.medsight_access;
}

function sendError(error: unknown): { status: number; body: Record<string, unknown> } {
  if (error instanceof PaidCallError) {
    return { status: error.status, body: { error: error.message } };
  }
  if (error instanceof UploadError) {
    return { status: error.status, body: { error: error.message } };
  }
  if (error instanceof AuthError || error instanceof MarketError) {
    const body: Record<string, unknown> = { error: error.message };
    if (error instanceof MarketError) {
      body.reasons = error.reasons;
    }
    return { status: error.status, body };
  }
  if (error instanceof ZodError) {
    return { status: 400, body: { error: 'Girdi doğrulanamadı' } };
  }
  throw error;
}

export async function registerMarketRoutes(app: FastifyInstance, market: MarketService) {
  app.get('/market/listings', async (request, reply) => {
    try {
      const query = request.query as { cursor?: string };
      return reply.send(market.listListings(bearer(request), query.cursor));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/market/listings/:id', async (request, reply) => {
    try {
      const params = request.params as { id: string };
      return reply.send(market.getListing(bearer(request), params.id));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/market/photos', { bodyLimit: 12_000_000 }, async (request, reply) => {
    try {
      return reply.code(201).send(market.uploadPhoto(bearer(request), request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/market/listings', async (request, reply) => {
    try {
      return reply.code(201).send(await market.createListing(bearer(request), request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/market/messages', async (request, reply) => {
    try {
      return reply.send(market.listMessages(bearer(request)));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/market/messages', async (request, reply) => {
    try {
      return reply.code(201).send(market.sendMessage(bearer(request), request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/market/reports', async (request, reply) => {
    try {
      return reply.code(201).send(market.report(bearer(request), request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/market/discounts', async (request, reply) => {
    try {
      return reply.send(market.listDiscounts(bearer(request)));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/market/discounts/open', async (request, reply) => {
    try {
      return reply.send(market.openDiscount(bearer(request), request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/market/moderation', async (request, reply) => {
    try {
      return reply.send(market.listQueue(bearer(request)));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/market/moderation/:id/decide', async (request, reply) => {
    try {
      const params = request.params as { id: string };
      return reply.send(market.decide(bearer(request), params.id, request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });
}
