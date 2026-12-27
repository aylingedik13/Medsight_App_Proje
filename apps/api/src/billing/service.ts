import {
  BILLING_CLAIM_REJECTED,
  BILLING_CONFIRM_REQUIRED,
  BILLING_RECEIPT_INVALID,
  BILLING_SCHEMA_VERSION,
  PRO_PRODUCT_ID,
  billingClaimSchema,
  billingConfirmSchema,
  billingPurchaseSchema,
  billingRestoreSchema,
  defaultBillingConfig,
  type BillingConfig,
  type BillingPlan,
  type BillingStatus,
  type BillingStatusView,
  type BillingStore,
} from '@medsight/shared';
import type { AuditLog } from '../privacy/audit.ts';
import { pseudonymFor } from '../privacy/publish-gate.ts';
import type { CostService } from '../privacy/cost-service.ts';
import { AuthError, type IdentityService } from '../identity/service.ts';
import type { IapAdapter } from './iap.ts';

export class BillingError extends Error {
  readonly status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = 'BillingError';
    this.status = status;
  }
}

type SubscriptionRecord = {
  userId: string;
  plan: BillingPlan;
  status: BillingStatus;
  store: BillingStore | null;
  productId: string | null;
  receipt: string | null;
  expiresAt: number | null;
  notesKept: true;
};

export function createBillingService(deps: {
  identity: IdentityService;
  cost: CostService;
  audit: AuditLog;
  iap: IapAdapter;
  config?: BillingConfig;
  now?: () => number;
}) {
  const config = deps.config ?? defaultBillingConfig;
  const now = deps.now ?? Date.now;
  const records = new Map<string, SubscriptionRecord>();

  function requireUser(accessToken: string | undefined) {
    return deps.identity.requireUser(accessToken).user;
  }

  function current(userId: string): SubscriptionRecord {
    const existing = records.get(userId);
    if (!existing) {
      return {
        userId,
        plan: 'free',
        status: 'none',
        store: null,
        productId: null,
        receipt: null,
        expiresAt: null,
        notesKept: true,
      };
    }
    if (
      (existing.status === 'active' || existing.status === 'canceled') &&
      existing.expiresAt !== null &&
      existing.expiresAt <= now()
    ) {
      const expired: SubscriptionRecord = { ...existing, plan: 'free', status: 'expired' };
      records.set(userId, expired);
      deps.cost.setPro(userId, false);
      return expired;
    }
    return existing;
  }

  function applyPro(userId: string, isPro: boolean) {
    deps.cost.setPro(userId, isPro);
  }

  function view(userId: string): BillingStatusView {
    const record = current(userId);
    const limits = deps.cost.quotaLimits(userId);
    const usage = deps.cost.usageFor(userId);
    return {
      schema_version: BILLING_SCHEMA_VERSION,
      plan: record.plan,
      status: record.status,
      store: record.store,
      productId: record.productId,
      expiresAt: record.expiresAt,
      dailyUsed: usage.daily,
      dailyLimit: limits.daily,
      monthlyUsed: usage.monthly,
      monthlyLimit: limits.monthly,
      quotaExceeded: usage.daily >= limits.daily || usage.monthly >= limits.monthly,
      priceUsd: config.proMonthlyPriceUsd,
      products: [{ id: PRO_PRODUCT_ID, plan: 'pro', priceUsd: config.proMonthlyPriceUsd, period: 'month' }],
    };
  }

  function activate(userId: string, store: BillingStore, receipt: string) {
    const record: SubscriptionRecord = {
      userId,
      plan: 'pro',
      status: 'active',
      store,
      productId: PRO_PRODUCT_ID,
      receipt,
      expiresAt: now() + config.periodMs,
      notesKept: true,
    };
    records.set(userId, record);
    applyPro(userId, true);
    return record;
  }

  return {
    config,
    status(accessToken: string | undefined) {
      const user = requireUser(accessToken);
      return view(user.id);
    },
    products() {
      return {
        schema_version: BILLING_SCHEMA_VERSION,
        products: [{ id: PRO_PRODUCT_ID, plan: 'pro' as const, priceUsd: config.proMonthlyPriceUsd, period: 'month' as const }],
      };
    },
    purchase(accessToken: string | undefined, body: unknown) {
      const user = requireUser(accessToken);
      if (body && typeof body === 'object' && 'isPro' in body && !('receipt' in body)) {
        throw new BillingError(BILLING_CLAIM_REJECTED, 403);
      }
      const parsed = billingPurchaseSchema.parse(body);
      if (!deps.iap.verify({ store: parsed.store, productId: parsed.productId, receipt: parsed.receipt })) {
        throw new BillingError(BILLING_RECEIPT_INVALID, 400);
      }
      activate(user.id, parsed.store, parsed.receipt);
      deps.audit.append({
        actorPseudonym: pseudonymFor(user.id),
        action: 'billing.purchase',
        detail: parsed.store,
      });
      return view(user.id);
    },
    restore(accessToken: string | undefined, body: unknown) {
      const user = requireUser(accessToken);
      const parsed = billingRestoreSchema.parse(body);
      const match = parsed.receipts.find((receipt) =>
        deps.iap.verify({ store: parsed.store, productId: PRO_PRODUCT_ID, receipt }),
      );
      if (!match) {
        const existing = current(user.id);
        if (existing.plan === 'pro' && existing.receipt) {
          return view(user.id);
        }
        throw new BillingError(BILLING_RECEIPT_INVALID, 400);
      }
      activate(user.id, parsed.store, match);
      deps.audit.append({
        actorPseudonym: pseudonymFor(user.id),
        action: 'billing.restore',
        detail: parsed.store,
      });
      return view(user.id);
    },
    cancel(accessToken: string | undefined, body: unknown) {
      const user = requireUser(accessToken);
      const parsed = billingConfirmSchema.safeParse(body);
      if (!parsed.success) {
        throw new BillingError(BILLING_CONFIRM_REQUIRED, 400);
      }
      const record = current(user.id);
      if (record.plan !== 'pro' || record.status === 'expired' || record.status === 'refunded') {
        throw new BillingError('İptal edilecek etkin abonelik yok', 400);
      }
      records.set(user.id, { ...record, status: 'canceled' });
      deps.audit.append({
        actorPseudonym: pseudonymFor(user.id),
        action: 'billing.cancel',
        detail: 'period_end',
      });
      return view(user.id);
    },
    refund(accessToken: string | undefined, body: unknown) {
      const user = requireUser(accessToken);
      const parsed = billingConfirmSchema.safeParse(body);
      if (!parsed.success) {
        throw new BillingError(BILLING_CONFIRM_REQUIRED, 400);
      }
      const record = current(user.id);
      if (record.status === 'none') {
        throw new BillingError('İade edilecek satın alma yok', 400);
      }
      records.set(user.id, { ...record, plan: 'free', status: 'refunded' });
      applyPro(user.id, false);
      deps.audit.append({
        actorPseudonym: pseudonymFor(user.id),
        action: 'billing.refund',
        detail: 'store_rules',
      });
      return view(user.id);
    },
    claim(accessToken: string | undefined, body: unknown) {
      requireUser(accessToken);
      billingClaimSchema.parse(body);
      throw new BillingError(BILLING_CLAIM_REJECTED, 403);
    },
    expireForTest(userId: string) {
      const record = records.get(userId);
      if (!record) {
        throw new AuthError('Kayıt yok', 404);
      }
      records.set(userId, { ...record, expiresAt: now() - 1 });
      current(userId);
    },
    recordFor(userId: string) {
      return current(userId);
    },
    deleteByOwner(userId: string) {
      records.delete(userId);
      deps.cost.setPro(userId, false);
    },
  };
}

export type BillingService = ReturnType<typeof createBillingService>;
