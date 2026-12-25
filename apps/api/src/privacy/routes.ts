import {
  RATE_LIMIT_MESSAGE,
  uploadRequestSchema,
} from '@medsight/shared';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { ZodError } from 'zod';
import { AuthError, type IdentityService } from '../identity/service.ts';
import type { AuditLog } from './audit.ts';
import { PaidCallError, type CostService } from './cost-service.ts';
import { PublishGateError, type PublishGate } from './publish-gate.ts';
import { RateLimitError, type RateLimiter } from './rate-limit.ts';
import { decodeBase64, UploadError, type UploadStore } from './uploads.ts';

function bearer(request: FastifyRequest): string | undefined {
  const header = request.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    return header.slice(7);
  }
  return request.cookies?.medsight_access;
}

function deviceId(request: FastifyRequest): string | undefined {
  const header = request.headers['x-device-id'];
  return typeof header === 'string' ? header : undefined;
}

function sendError(error: unknown): { status: number; body: Record<string, unknown> } {
  if (error instanceof AuthError) {
    return { status: error.status, body: { error: error.message } };
  }
  if (error instanceof RateLimitError) {
    return { status: 429, body: { error: RATE_LIMIT_MESSAGE } };
  }
  if (error instanceof PaidCallError) {
    return { status: error.status, body: { error: error.message } };
  }
  if (error instanceof UploadError) {
    return { status: error.status, body: { error: error.message } };
  }
  if (error instanceof PublishGateError) {
    return {
      status: error.status,
      body: {
        error: error.message,
        reasons: error.decision.reasons,
        piiCategories: error.decision.piiCategories,
        moderationCategories: error.decision.moderationCategories,
      },
    };
  }
  if (error instanceof ZodError) {
    return { status: 400, body: { error: 'Girdi doğrulanamadı' } };
  }
  throw error;
}

export async function registerPrivacyRoutes(
  app: FastifyInstance,
  deps: {
    identity: IdentityService;
    uploads: UploadStore;
    gate: PublishGate;
    limiter: RateLimiter;
    cost: CostService;
    audit: AuditLog;
  },
) {
  function guard(request: FastifyRequest) {
    const { user, session } = deps.identity.requireUser(bearer(request));
    deps.limiter.check({
      userId: user.id,
      ip: request.ip,
      deviceId: deviceId(request) ?? session.deviceId,
    });
    return user;
  }

  app.post('/uploads', { bodyLimit: 12_000_000 }, async (request, reply) => {
    try {
      const user = guard(request);
      const parsed = uploadRequestSchema.parse(request.body);
      const record = deps.uploads.accept({
        ownerId: user.id,
        filename: parsed.filename,
        declaredMime: parsed.mime,
        bytes: decodeBase64(parsed.contentBase64),
      });
      deps.audit.append({
        actorPseudonym: user.id.slice(0, 8),
        action: 'upload_quarantine',
        detail: record.mime,
      });
      return reply.code(201).send({
        uploadId: record.id,
        status: record.status,
        mime: record.mime,
      });
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/publish', async (request, reply) => {
    try {
      const user = guard(request);
      const decision = await deps.gate.evaluate({ userId: user.id, body: request.body });
      return reply.code(200).send(decision);
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/admin/cost-alerts', async (request, reply) => {
    try {
      const user = guard(request);
      if (user.role !== 'admin' || !user.totpEnabled) {
        return reply.code(403).send({ error: 'Yetki yok' });
      }
      return { alerts: deps.cost.alerts(), spentUsd: deps.cost.spentUsd() };
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/paid/preview', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const user = guard(request);
      await deps.cost.runPaidCall({
        userId: user.id,
        actorPseudonym: user.id.slice(0, 8),
        kind: 'model',
        amountUsd: 0.01,
        execute: async () => ({ ok: true }),
      });
      return { ok: true };
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });
}
