import { z } from 'zod';
import { schemaVersionSchema } from './schema-version.ts';
import { defaultQuotaConfig, type QuotaConfig } from './quota.ts';

export const BILLING_SCHEMA_VERSION = 1;
export const PRO_PRODUCT_ID = 'medsight.pro.monthly';
export const BILLING_PERIOD_MS = 30 * 24 * 60 * 60 * 1000;

export const billingPlans = ['free', 'pro'] as const;
export type BillingPlan = (typeof billingPlans)[number];

export const billingStores = ['apple', 'google', 'mock'] as const;
export type BillingStore = (typeof billingStores)[number];

export const billingStatuses = ['none', 'active', 'canceled', 'expired', 'refunded'] as const;
export type BillingStatus = (typeof billingStatuses)[number];

export const BILLING_CLAIM_REJECTED = 'Pro bilgisi istemciden alınmaz; sunucu doğrular.';
export const BILLING_RECEIPT_INVALID = 'Satın alma belgesi doğrulanamadı.';
export const BILLING_CONFIRM_REQUIRED = 'Bu işlem açık onay ister.';
export const BILLING_QUOTA_TITLE = 'Kota doldu';
export const BILLING_DATA_KEPT = 'Abonelik bitince Pro özellikler kapanır; verilerin silinmez.';

export type BillingConfig = {
  proMonthlyPriceUsd: number;
  storeCommissionRate: number;
  marginRate: number;
  periodMs: number;
  quota: QuotaConfig;
};

export const defaultBillingConfig: BillingConfig = {
  proMonthlyPriceUsd: 4.99,
  storeCommissionRate: 0.15,
  marginRate: 0.2,
  periodMs: BILLING_PERIOD_MS,
  quota: { ...defaultQuotaConfig },
};

export const billingPurchaseSchema = z.object({
  schema_version: schemaVersionSchema,
  store: z.enum(billingStores),
  productId: z.literal(PRO_PRODUCT_ID),
  receipt: z.string().trim().min(8).max(400),
});
export type BillingPurchaseInput = z.infer<typeof billingPurchaseSchema>;

export const billingRestoreSchema = z.object({
  schema_version: schemaVersionSchema,
  store: z.enum(billingStores),
  receipts: z.array(z.string().trim().min(8).max(400)).max(20),
});
export type BillingRestoreInput = z.infer<typeof billingRestoreSchema>;

export const billingConfirmSchema = z.object({
  schema_version: schemaVersionSchema,
  confirm: z.literal(true),
});
export type BillingConfirmInput = z.infer<typeof billingConfirmSchema>;

export const billingClaimSchema = z.object({
  schema_version: schemaVersionSchema,
  isPro: z.boolean(),
  plan: z.enum(billingPlans).optional(),
});
export type BillingClaimInput = z.infer<typeof billingClaimSchema>;

export const billingProductSchema = z.object({
  id: z.literal(PRO_PRODUCT_ID),
  plan: z.literal('pro'),
  priceUsd: z.number().positive(),
  period: z.literal('month'),
});
export type BillingProduct = z.infer<typeof billingProductSchema>;

export const billingStatusSchema = z.object({
  schema_version: schemaVersionSchema,
  plan: z.enum(billingPlans),
  status: z.enum(billingStatuses),
  store: z.enum(billingStores).nullable(),
  productId: z.string().nullable(),
  expiresAt: z.number().int().nonnegative().nullable(),
  dailyUsed: z.number().int().nonnegative(),
  dailyLimit: z.number().int().positive(),
  monthlyUsed: z.number().int().nonnegative(),
  monthlyLimit: z.number().int().positive(),
  quotaExceeded: z.boolean(),
  priceUsd: z.number().positive(),
  products: z.array(billingProductSchema),
});
export type BillingStatusView = z.infer<typeof billingStatusSchema>;

export function billingConfigFromValues(input: {
  proMonthlyPriceUsd?: number | undefined;
  storeCommissionRate?: number | undefined;
  marginRate?: number | undefined;
  freeDaily?: number | undefined;
  freeMonthly?: number | undefined;
  proDaily?: number | undefined;
  proMonthly?: number | undefined;
}): BillingConfig {
  return {
    proMonthlyPriceUsd: input.proMonthlyPriceUsd ?? defaultBillingConfig.proMonthlyPriceUsd,
    storeCommissionRate: input.storeCommissionRate ?? defaultBillingConfig.storeCommissionRate,
    marginRate: input.marginRate ?? defaultBillingConfig.marginRate,
    periodMs: defaultBillingConfig.periodMs,
    quota: {
      ...defaultQuotaConfig,
      freeDaily: input.freeDaily ?? defaultQuotaConfig.freeDaily,
      freeMonthly: input.freeMonthly ?? defaultQuotaConfig.freeMonthly,
      proDaily: input.proDaily ?? defaultQuotaConfig.proDaily,
      proMonthly: input.proMonthly ?? defaultQuotaConfig.proMonthly,
    },
  };
}

export function quotaLimitsForPlan(plan: BillingPlan, quota: QuotaConfig): { daily: number; monthly: number } {
  if (plan === 'pro') {
    return { daily: quota.proDaily, monthly: quota.proMonthly };
  }
  return { daily: quota.freeDaily, monthly: quota.freeMonthly };
}

export function suggestedProPriceUsd(input: {
  monthlyCostUsd: number;
  activeUsers: number;
  storeCommissionRate: number;
  marginRate: number;
}): number {
  if (input.activeUsers <= 0) {
    return 0;
  }
  const perUser = input.monthlyCostUsd / input.activeUsers;
  const price = perUser * (1 + input.storeCommissionRate + input.marginRate);
  return Math.round(price * 10000) / 10000;
}

export function mockReceipt(store: BillingStore, productId: string, nonce: string): string {
  return `mock.${store}.${productId}.${nonce}`;
}

export function receiptLooksValid(receipt: string, store: BillingStore, productId: string): boolean {
  return receipt.startsWith(`mock.${store}.${productId}.`) && receipt.length >= 8;
}
