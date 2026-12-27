import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import {
  refreshSchema,
  sessionParamsSchema,
  totpEnableSchema,
  totpSetupResponseSchema,
} from '@medsight/shared';
import { z, ZodError } from 'zod';
import { AuthError, type AuthTokens, type IdentityService } from './service.ts';

const allowedOrigins = new Set([
  'http://localhost:8081',
  'http://127.0.0.1:8081',
  'http://localhost:19006',
  'http://127.0.0.1:19006',
]);

function bearer(request: FastifyRequest): string | undefined {
  const header = request.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    return header.slice(7);
  }
  return request.cookies?.medsight_access;
}

function sendError(error: unknown): { status: number; body: { error: string } } {
  if (error instanceof AuthError) {
    return { status: error.status, body: { error: error.message } };
  }
  if (error instanceof ZodError) {
    return { status: 400, body: { error: 'Girdi doğrulanamadı' } };
  }
  throw error;
}

function applyCors(request: FastifyRequest, reply: FastifyReply) {
  const origin = request.headers.origin;
  if (origin && allowedOrigins.has(origin)) {
    reply.header('Access-Control-Allow-Origin', origin);
    reply.header('Access-Control-Allow-Credentials', 'true');
    reply.header('Vary', 'Origin');
  }
}

export async function registerAuthRoutes(
  app: FastifyInstance,
  identity: IdentityService,
  academicApprovedOf: (userId: string) => boolean = () => false,
) {
  function withAcademic<T extends { id: string }>(profile: T): T & { academicApproved: boolean } {
    return { ...profile, academicApproved: academicApprovedOf(profile.id) };
  }

  function withAuthAcademic<T extends { profile: { id: string } }>(result: T): T {
    return { ...result, profile: withAcademic(result.profile) };
  }

  app.addHook('onRequest', async (request, reply) => {
    applyCors(request, reply);
    if (request.method === 'OPTIONS') {
      reply.header('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
      reply.header('Access-Control-Allow-Headers', 'content-type,authorization,x-medsight-client,x-device-id');
      return reply.code(204).send();
    }
  });

  app.post('/auth/register/email', async (request, reply) => {
    try {
      const result = await identity.registerEmail(request.body);
      setAuthCookies(reply, result.tokens);
      return reply.code(201).send(withAuthAcademic(result));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/auth/login/email', async (request, reply) => {
    try {
      const result = await identity.loginEmail(request.body);
      setAuthCookies(reply, result.tokens);
      return withAuthAcademic(result);
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/auth/otp/request', async (request, reply) => {
    try {
      return await identity.requestOtp(request.body);
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/auth/otp/verify', async (request, reply) => {
    try {
      const result = await identity.verifyOtp(request.body);
      setAuthCookies(reply, result.tokens);
      return withAuthAcademic(result);
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/auth/refresh', async (request, reply) => {
    try {
      const body = refreshBodySchema.parse(request.body ?? {});
      const parsed = refreshSchema.parse({
        refreshToken: body.refreshToken ?? request.cookies?.medsight_refresh,
        deviceId: body.deviceId ?? 'web-device',
      });
      const result = identity.refresh(parsed);
      setAuthCookies(reply, result.tokens);
      return withAuthAcademic(result);
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/me', async (request, reply) => {
    try {
      return withAcademic(identity.me(bearer(request)));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.patch('/me', async (request, reply) => {
    try {
      return withAcademic(identity.updateProfile(bearer(request), request.body));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.get('/auth/sessions', async (request, reply) => {
    try {
      return { sessions: identity.listSessions(bearer(request)) };
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.delete('/auth/sessions/:id', async (request, reply) => {
    try {
      const params = sessionParamsSchema.parse(request.params);
      return identity.revokeSession(bearer(request), params.id);
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/auth/logout', async (request, reply) => {
    try {
      const result = identity.logout(bearer(request));
      clearAuthCookies(reply);
      return result;
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/auth/logout-all', async (request, reply) => {
    try {
      const result = identity.logoutAll(bearer(request));
      clearAuthCookies(reply);
      return result;
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/auth/password', async (request, reply) => {
    try {
      const result = await identity.changePassword(bearer(request), request.body);
      setAuthCookies(reply, result.tokens);
      return withAuthAcademic(result);
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/auth/2fa/setup', async (request, reply) => {
    try {
      return totpSetupResponseSchema.parse(identity.setupTotp(bearer(request)));
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/auth/2fa/enable', async (request, reply) => {
    try {
      const parsed = totpEnableSchema.parse(request.body);
      const result = await identity.enableTotp(bearer(request), parsed.code);
      setAuthCookies(reply, result.tokens);
      return withAuthAcademic(result);
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/me/freeze', async (request, reply) => {
    try {
      const result = identity.freeze(bearer(request));
      clearAuthCookies(reply);
      return result;
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/auth/unfreeze', async (request, reply) => {
    try {
      const result = await identity.unfreeze(request.body);
      setAuthCookies(reply, result.tokens);
      return withAuthAcademic(result);
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/me/delete-request', async (request, reply) => {
    try {
      return identity.requestDeletion(bearer(request), request.body);
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/auth/phone/request', async (request, reply) => {
    try {
      return await identity.requestPhoneChange(bearer(request), request.body);
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });

  app.post('/auth/phone/confirm', async (request, reply) => {
    try {
      const result = await identity.confirmPhoneChange(bearer(request), request.body);
      setAuthCookies(reply, result.tokens);
      return withAuthAcademic(result);
    } catch (error) {
      const mapped = sendError(error);
      return reply.code(mapped.status).send(mapped.body);
    }
  });
}

const refreshBodySchema = z.object({
  refreshToken: z.string().min(16).optional(),
  deviceId: z.string().trim().min(8).max(80).optional(),
});

function cookieOptions(expiresAt: number) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    path: '/',
    secure: process.env.NODE_ENV === 'production',
    maxAge: Math.max(1, Math.floor((expiresAt - Date.now()) / 1000)),
  };
}

function setAuthCookies(reply: FastifyReply, tokens: AuthTokens) {
  reply.setCookie('medsight_access', tokens.accessToken, cookieOptions(tokens.accessExpiresAt));
  reply.setCookie('medsight_refresh', tokens.refreshToken, cookieOptions(tokens.refreshExpiresAt));
}

function clearAuthCookies(reply: FastifyReply) {
  reply.clearCookie('medsight_access', { path: '/' });
  reply.clearCookie('medsight_refresh', { path: '/' });
}
