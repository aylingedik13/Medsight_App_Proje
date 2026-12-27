import {
  chargeSpend,
  defaultQuotaConfig,
  PAID_CAP_MESSAGE,
  paidFeaturesAllowed,
  type PaidCallKind,
  type QuotaConfig,
  type RuntimeEnv,
  type SpendLedgers,
} from '@medsight/shared';
import { createMutex } from './mutex.ts';

export type UsageRecord = {
  at: number;
  actorPseudonym: string;
  kind: PaidCallKind;
  count: number;
};

export type CostAlert = {
  at: number;
  threshold: 50 | 80 | 100;
  spentUsd: number;
  capUsd: number;
};

export class PaidCallError extends Error {
  readonly status: number;

  constructor(message: string, status = 402) {
    super(message);
    this.name = 'PaidCallError';
    this.status = status;
  }
}

export type CostServiceOptions = {
  appEnv: RuntimeEnv;
  paidFeaturesEnabled: boolean;
  capUsd: number;
  quota?: QuotaConfig;
  now?: () => number;
};

function dayKey(at: number): string {
  return new Date(at).toISOString().slice(0, 10);
}

function monthKey(at: number): string {
  return new Date(at).toISOString().slice(0, 7);
}

export function createCostService(options: CostServiceOptions) {
  const quota = options.quota ?? defaultQuotaConfig;
  const now = options.now ?? Date.now;
  const lock = createMutex();
  let ledgers: SpendLedgers = { development: 0, production: 0 };
  const daily = new Map<string, number>();
  const monthly = new Map<string, number>();
  const usage: UsageRecord[] = [];
  const alerts: CostAlert[] = [];
  const seenThresholds = new Set<number>();
  const proUsers = new Set<string>();
  let killed = false;
  let todaySpendKey = dayKey(now());
  let spentToday = 0;

  function spent(): number {
    return options.appEnv === 'development' ? ledgers.development : ledgers.production;
  }

  function notifyThresholds() {
    const ratio = options.capUsd === 0 ? 1 : spent() / options.capUsd;
    const thresholds: Array<50 | 80 | 100> = [50, 80, 100];
    for (const threshold of thresholds) {
      if (ratio * 100 >= threshold && !seenThresholds.has(threshold)) {
        seenThresholds.add(threshold);
        alerts.push({
          at: now(),
          threshold,
          spentUsd: spent(),
          capUsd: options.capUsd,
        });
      }
    }
  }

  function paidOpen(): boolean {
    if (killed) {
      return false;
    }
    return paidFeaturesAllowed({
      paidFeaturesEnabled: options.paidFeaturesEnabled,
      spentUsd: spent(),
      capUsd: options.capUsd,
    });
  }

  return {
    setPro(userId: string, isPro: boolean) {
      if (isPro) {
        proUsers.add(userId);
      } else {
        proUsers.delete(userId);
      }
    },
    isPro(userId: string) {
      return proUsers.has(userId);
    },
    quotaLimits(userId: string) {
      const isPro = proUsers.has(userId);
      return {
        daily: isPro ? quota.proDaily : quota.freeDaily,
        monthly: isPro ? quota.proMonthly : quota.freeMonthly,
      };
    },
    usageFor(userId: string) {
      const at = now();
      return {
        daily: daily.get(`${userId}:${dayKey(at)}`) ?? 0,
        monthly: monthly.get(`${userId}:${monthKey(at)}`) ?? 0,
      };
    },
    paidFeaturesOpen() {
      return paidOpen();
    },
    alerts() {
      return [...alerts];
    },
    usage() {
      return [...usage];
    },
    spentUsd() {
      return spent();
    },
    spentTodayUsd() {
      const key = dayKey(now());
      if (key !== todaySpendKey) {
        todaySpendKey = key;
        spentToday = 0;
      }
      return spentToday;
    },
    async runPaidCall<T>(input: {
      userId: string;
      actorPseudonym: string;
      kind: PaidCallKind;
      amountUsd: number;
      allowWhenPaidDisabled?: boolean;
      execute: () => Promise<T>;
    }): Promise<T> {
      return lock(async () => {
        const at = now();
        const isPro = proUsers.has(input.userId);
        const dailyLimit = isPro ? quota.proDaily : quota.freeDaily;
        const monthlyLimit = isPro ? quota.proMonthly : quota.freeMonthly;
        const dailyKey = `${input.userId}:${dayKey(at)}`;
        const monthlyKey = `${input.userId}:${monthKey(at)}`;
        const nextDaily = (daily.get(dailyKey) ?? 0) + 1;
        const nextMonthly = (monthly.get(monthlyKey) ?? 0) + 1;
        if (nextDaily > dailyLimit || nextMonthly > monthlyLimit) {
          throw new PaidCallError(PAID_CAP_MESSAGE, 429);
        }

        const mustCharge = input.amountUsd > 0;
        if (mustCharge && !paidOpen() && !input.allowWhenPaidDisabled) {
          throw new PaidCallError(PAID_CAP_MESSAGE, 402);
        }

        if (mustCharge) {
          try {
            ledgers = chargeSpend({
              keyKind: options.appEnv === 'development' ? 'development' : 'production',
              budgetKind: options.appEnv === 'development' ? 'development' : 'production',
              amountUsd: input.amountUsd,
              capUsd: options.capUsd,
              ledgers,
            });
          } catch {
            killed = true;
            if (!seenThresholds.has(100)) {
              seenThresholds.add(100);
              alerts.push({
                at: now(),
                threshold: 100,
                spentUsd: spent(),
                capUsd: options.capUsd,
              });
            }
            notifyThresholds();
            throw new PaidCallError(PAID_CAP_MESSAGE, 402);
          }
          notifyThresholds();
          const key = dayKey(at);
          if (key !== todaySpendKey) {
            todaySpendKey = key;
            spentToday = 0;
          }
          spentToday += input.amountUsd;
        }

        daily.set(dailyKey, nextDaily);
        monthly.set(monthlyKey, nextMonthly);
        usage.push({
          at,
          actorPseudonym: input.actorPseudonym,
          kind: input.kind,
          count: 1,
        });
        return input.execute();
      });
    },
  };
}

export type CostService = ReturnType<typeof createCostService>;
