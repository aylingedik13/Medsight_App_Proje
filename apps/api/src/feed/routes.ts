import type { FastifyInstance, FastifyRequest } from 'fastify';
import { ZodError } from 'zod';
import { AuthError } from '../identity/service.ts';
import { FeedError, type FeedService } from './service.ts';

function bearer(request: FastifyRequest): string | undefined {
  const header = request.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    return header.slice(7);
  }
  return request.cookies?.medsight_access;
}

function sendError(error: unknown): { status: number; body: Record<string, unknown> } {
  if (error instanceof AuthError || error instanceof FeedError) {
    const body: Record<string, unknown> = { error: error.message };
    if (error instanceof FeedError) {
      body.reasons = error.reasons;
      body.piiCategories = error.piiCategories;
      body.moderationCategories = error.moderationCategories;
    }
    return { status: error.status, body };
  }
  if (error instanceof ZodError) {
    return { status: 400, body: { error: 'Girdi doğrulanamadı' } };
  }
  throw error;
}

export async function registerFeedRoutes(app: FastifyInstance, feed: FeedService) {
  app.get('/feed', async (request, reply) => {
    try {
      const query = request.query as { chip?: string; cursor?: string; limit?: string };
      return reply.send(
        feed.listFeed(bearer(request), {
          ...(query.chip ? { chip: query.chip } : {}),
          ...(query.cursor ? { cursor: query.cursor } : {}),
          ...(query.limit ? { limit: Number(query.limit) } : {}),
        }),
      );
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/feed/stories', async (request, reply) => {
    try {
      return reply.send(feed.listStories(bearer(request)));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/feed/posts', async (request, reply) => {
    try {
      return reply.code(201).send(await feed.createPost(bearer(request), request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.patch('/feed/posts/:id', async (request, reply) => {
    try {
      const params = request.params as { id: string };
      return reply.send(await feed.editPost(bearer(request), params.id, request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/feed/posts/:id/like', async (request, reply) => {
    try {
      const params = request.params as { id: string };
      return reply.send(feed.like(bearer(request), params.id));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/feed/posts/:id/save', async (request, reply) => {
    try {
      const params = request.params as { id: string };
      return reply.send(feed.save(bearer(request), params.id));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/feed/posts/:id/share', async (request, reply) => {
    try {
      const params = request.params as { id: string };
      return reply.send(feed.share(bearer(request), params.id));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/feed/posts/:id/comments', async (request, reply) => {
    try {
      const params = request.params as { id: string };
      return reply.send(feed.listComments(bearer(request), params.id));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/feed/posts/:id/comments', async (request, reply) => {
    try {
      const params = request.params as { id: string };
      return reply.code(201).send(await feed.comment(bearer(request), params.id, request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/feed/posts/:id/media', async (request, reply) => {
    try {
      const params = request.params as { id: string };
      return reply.send(feed.media(bearer(request), params.id));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/feed/stories', async (request, reply) => {
    try {
      return reply.code(201).send(await feed.createStory(bearer(request), request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/feed/follow', async (request, reply) => {
    try {
      return reply.send(feed.follow(bearer(request), request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.delete('/feed/follow/:userId', async (request, reply) => {
    try {
      const params = request.params as { userId: string };
      return reply.send(feed.unfollow(bearer(request), params.userId));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/feed/reports', async (request, reply) => {
    try {
      return reply.code(201).send(feed.report(bearer(request), request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/feed/blocks', async (request, reply) => {
    try {
      return reply.send(feed.block(bearer(request), request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/feed/mutes', async (request, reply) => {
    try {
      return reply.send(feed.mute(bearer(request), request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/feed/listings', async (request, reply) => {
    try {
      return reply.send(feed.listListings(bearer(request)));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/feed/listings', async (request, reply) => {
    try {
      return reply.code(201).send(await feed.createListing(bearer(request), request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/feed/messages', async (request, reply) => {
    try {
      return reply.send(feed.listMessages(bearer(request)));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/feed/messages', async (request, reply) => {
    try {
      return reply.code(201).send(await feed.sendMessage(bearer(request), request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/feed/academic', async (request, reply) => {
    try {
      return reply.send(feed.setAcademic(bearer(request), request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/feed/moderation', async (request, reply) => {
    try {
      return reply.send(feed.listQueue(bearer(request)));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/feed/moderation/:id/decide', async (request, reply) => {
    try {
      const params = request.params as { id: string };
      return reply.send(feed.decide(bearer(request), params.id, request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });
}
