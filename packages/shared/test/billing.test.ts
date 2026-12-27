import { describe, expect, it } from 'vitest';
import {
  billingClaimSchema,
  billingPurchaseSchema,
  defaultBillingConfig,
  mockReceipt,
  quotaLimitsForPlan,
  receiptLooksValid,
  suggestedProPriceUsd,
} from '../src/billing.ts';

describe('Faz 20 faturalama kuralları', () => {
  it('kota limitlerini plana göre yapılandırmadan okur', () => {
    expect(quotaLimitsForPlan('free', defaultBillingConfig.quota)).toEqual({
      daily: defaultBillingConfig.quota.freeDaily,
      monthly: defaultBillingConfig.quota.freeMonthly,
    });
    expect(quotaLimitsForPlan('pro', { ...defaultBillingConfig.quota, proDaily: 9, proMonthly: 90 })).toEqual({
      daily: 9,
      monthly: 90,
    });
  });

  it('önerilen fiyatı maliyet, komisyon ve pay ile hesaplar', () => {
    expect(
      suggestedProPriceUsd({
        monthlyCostUsd: 50,
        activeUsers: 10,
        storeCommissionRate: 0.15,
        marginRate: 0.2,
      }),
    ).toBe(6.75);
    expect(
      suggestedProPriceUsd({
        monthlyCostUsd: 50,
        activeUsers: 0,
        storeCommissionRate: 0.15,
        marginRate: 0.2,
      }),
    ).toBe(0);
  });

  it('mock belgeyi mağaza ve ürünle doğrular', () => {
    const receipt = mockReceipt('apple', 'medsight.pro.monthly', 'abc12345');
    expect(receiptLooksValid(receipt, 'apple', 'medsight.pro.monthly')).toBe(true);
    expect(receiptLooksValid(receipt, 'google', 'medsight.pro.monthly')).toBe(false);
    expect(receiptLooksValid('client-says-pro', 'mock', 'medsight.pro.monthly')).toBe(false);
  });

  it('satın alma belgesiz Pro iddiasını şema olarak kabul etmez', () => {
    expect(() =>
      billingPurchaseSchema.parse({
        schema_version: 1,
        store: 'mock',
        productId: 'medsight.pro.monthly',
      }),
    ).toThrow();
    expect(billingClaimSchema.parse({ schema_version: 1, isPro: true }).isPro).toBe(true);
  });
});
