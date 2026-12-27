import type { FastifyInstance, FastifyRequest } from 'fastify';
import { ZodError } from 'zod';
import { AuthError } from '../identity/service.ts';
import { PaidCallError } from '../privacy/cost-service.ts';
import { SigiError, type SigiService } from './service.ts';

function bearer(request: FastifyRequest): string | undefined {
  const header = request.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    return header.slice(7);
  }
  return request.cookies?.medsight_access;
}

function sendError(error: unknown): { status: number; body: { error: string } } {
  if (error instanceof AuthError || error instanceof SigiError || error instanceof PaidCallError) {
    return { status: error.status, body: { error: error.message } };
  }
  if (error instanceof ZodError) {
    return { status: 400, body: { error: 'Girdi doğrulanamadı' } };
  }
  throw error;
}

export async function registerSigiRoutes(app: FastifyInstance, sigi: SigiService) {
  app.get('/sigi/articles', async (request, reply) => {
    try {
      const query = request.query as { q?: string; filter?: string; locale?: string };
      return sigi.listArticles(bearer(request), {
        ...(query.q ? { q: query.q } : {}),
        ...(query.filter ? { filter: query.filter } : {}),
        locale: query.locale === 'en' ? 'en' : 'tr',
      });
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/sigi/quota', async (request, reply) => {
    try {
      return sigi.quota(bearer(request));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/sigi/chat', async (request, reply) => {
    try {
      const body = request.body;
      const wantsStream =
        Boolean(
          body &&
            typeof body === 'object' &&
            'stream' in body &&
            body.stream === true,
        ) || request.headers.accept === 'text/event-stream';
      if (!wantsStream) {
        return await sigi.answer(bearer(request), body);
      }
      reply.hijack();
      reply.raw.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      });
      for await (const event of sigi.stream(bearer(request), body)) {
        reply.raw.write(`data: ${JSON.stringify(event)}\n\n`);
      }
      reply.raw.end();
      return reply;
    } catch (error) {
      const mapped = sendError(error);
      if (reply.raw.headersSent) {
        reply.raw.write(`data: ${JSON.stringify({ type: 'error', error: mapped.body.error })}\n\n`);
        reply.raw.end();
        return reply;
      }
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/sigi/questions', async (request, reply) => {
    try {
      return sigi.createQuestion(bearer(request), request.body);
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/sigi/questions/answer', async (request, reply) => {
    try {
      return sigi.gradeAnswer(bearer(request), request.body);
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/sigi/pool/candidates', async (request, reply) => {
    try {
      return reply.code(201).send(await sigi.submitCandidate(bearer(request), request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/sigi/pool/from-chat', async (request, reply) => {
    try {
      return reply.code(201).send(await sigi.submitFromChat(bearer(request), request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/sigi/pool/from-share', async (request, reply) => {
    try {
      return reply.code(201).send(await sigi.submitFromShare(bearer(request), request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/sigi/pool/bulk', async (request, reply) => {
    try {
      return reply.code(202).send(await sigi.startBulkIngest(bearer(request), request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/sigi/pool/bulk/:id', async (request, reply) => {
    try {
      const params = request.params as { id: string };
      return sigi.getBulkJob(bearer(request), params.id);
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/sigi/pool/topics', async (request, reply) => {
    try {
      return sigi.topicTree(bearer(request));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/sigi/pool/bulk-report', async (request, reply) => {
    try {
      return sigi.bulkReport(bearer(request));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/sigi/pool/eval', async (request, reply) => {
    try {
      return sigi.runEval(bearer(request));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/sigi/pool/mine', async (request, reply) => {
    try {
      return sigi.listMine(bearer(request));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/sigi/pool/review-queue', async (request, reply) => {
    try {
      return sigi.reviewQueue(bearer(request));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/sigi/pool/audit', async (request, reply) => {
    try {
      return sigi.listReviewAudit(bearer(request));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/sigi/pool/review', async (request, reply) => {
    try {
      return sigi.reviewCandidate(bearer(request), request.body);
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/sigi/pool/quality-check', async (request, reply) => {
    try {
      return sigi.runQualityCheck(bearer(request));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/sigi/pool/refresh', async (request, reply) => {
    try {
      return sigi.refreshReferences(bearer(request));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/sigi/personal-files', async (request, reply) => {
    try {
      return await sigi.savePersonalFile(bearer(request), request.body);
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/sigi/personal-files', async (request, reply) => {
    try {
      return sigi.listPersonalFiles(bearer(request));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/sigi/search/propose', async (request, reply) => {
    try {
      return reply.code(201).send(sigi.proposeSearchSource(bearer(request), request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/sigi/contributions', async (request, reply) => {
    try {
      return reply.code(201).send(sigi.proposeContribution(bearer(request), request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/sigi/contributions/mine', async (request, reply) => {
    try {
      return sigi.listContributions(bearer(request));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/sigi/contributions/withdraw', async (request, reply) => {
    try {
      return sigi.withdrawContribution(bearer(request), request.body);
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/sigi/contributions/process', async (request, reply) => {
    try {
      return sigi.processContributions(bearer(request), request.body);
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });
}
