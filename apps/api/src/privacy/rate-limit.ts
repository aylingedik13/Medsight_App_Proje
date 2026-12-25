import { defaultQuotaConfig, RATE_LIMIT_MESSAGE, type QuotaConfig } from '@medsight/shared';

type Hit = { at: number };

export class RateLimitError extends Error {
  readonly status = 429;

  constructor(message = RATE_LIMIT_MESSAGE) {
    super(message);
    this.name = 'RateLimitError';
  }
}

export function createRateLimiter(config: QuotaConfig = defaultQuotaConfig, now: () => number = Date.now) {
  const buckets = new Map<string, Hit[]>();
  const blockedUntil = new Map<string, number>();

  function prune(key: string, windowMs: number): Hit[] {
    const cutoff = now() - windowMs;
    const next = (buckets.get(key) ?? []).filter((hit) => hit.at > cutoff);
    buckets.set(key, next);
    return next;
  }

  function hit(key: string, limit: number, windowMs: number) {
    const until = blockedUntil.get(key) ?? 0;
    if (until > now()) {
      throw new RateLimitError();
    }
    const current = prune(key, windowMs);
    current.push({ at: now() });
    buckets.set(key, current);
    if (current.length > limit) {
      blockedUntil.set(key, now() + windowMs);
      throw new RateLimitError();
    }
  }

  return {
    check(input: { userId?: string; ip: string; deviceId?: string }) {
      hit(`ip:${input.ip}`, config.ipPerMinute, 60_000);
      if (input.userId) {
        hit(`user:${input.userId}`, config.userPerMinute, 60_000);
      }
      if (input.deviceId) {
        hit(`device:${input.deviceId}`, config.devicePerMinute, 60_000);
      }
      const burstKey = `burst:${input.userId ?? input.ip}:${input.deviceId ?? 'nodevice'}`;
      hit(burstKey, config.burstLimit, config.burstWindowMs);
    },
  };
}

export type RateLimiter = ReturnType<typeof createRateLimiter>;
