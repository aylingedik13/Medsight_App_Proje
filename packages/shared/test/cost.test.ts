import { describe, expect, it } from 'vitest';
import { chargeSpend, CostControlError, paidFeaturesAllowed, resolveProviderKey } from '../src/cost.ts';

describe('maliyet kontrolü', () => {
  it('geliştirmede geliştirme anahtarını seçer', () => {
    const resolved = resolveProviderKey({
      appEnv: 'development',
      developmentKey: 'dev-key',
      productionKey: 'prod-key',
    });
    expect(resolved.key).toBe('dev-key');
    expect(resolved.budgetKind).toBe('development');
  });

  it('geliştirme anahtarı üretim bütçesini harcayamaz', () => {
    expect(() =>
      chargeSpend({
        keyKind: 'development',
        budgetKind: 'production',
        amountUsd: 1,
        capUsd: 50,
        ledgers: { development: 0, production: 0 },
      }),
    ).toThrow(CostControlError);
    expect(() =>
      chargeSpend({
        keyKind: 'development',
        budgetKind: 'production',
        amountUsd: 1,
        capUsd: 50,
        ledgers: { development: 0, production: 0 },
      }),
    ).toThrow(/üretim bütçesini harcayamaz/);
  });

  it('tavan dolunca ücretli özellik kapanır', () => {
    expect(
      paidFeaturesAllowed({
        paidFeaturesEnabled: true,
        spentUsd: 50,
        capUsd: 50,
      }),
    ).toBe(false);
  });

  it('ücretli özellik varsayılan olarak kapalıdır', () => {
    expect(
      paidFeaturesAllowed({
        paidFeaturesEnabled: false,
        spentUsd: 0,
        capUsd: 5,
      }),
    ).toBe(false);
  });
});
