export type RuntimeEnv = 'development' | 'production';
export type KeyKind = 'development' | 'production';
export type BudgetKind = 'development' | 'production';

export type SpendLedgers = {
  development: number;
  production: number;
};

export class CostControlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CostControlError';
  }
}

export function resolveProviderKey(input: {
  appEnv: RuntimeEnv;
  developmentKey: string;
  productionKey: string;
}): { key: string; keyKind: KeyKind; budgetKind: BudgetKind } {
  if (input.developmentKey === input.productionKey) {
    throw new CostControlError('Geliştirme ve üretim API anahtarları ayrı olmalıdır');
  }

  if (input.appEnv === 'development') {
    return {
      key: input.developmentKey,
      keyKind: 'development',
      budgetKind: 'development',
    };
  }

  return {
    key: input.productionKey,
    keyKind: 'production',
    budgetKind: 'production',
  };
}

export function chargeSpend(input: {
  keyKind: KeyKind;
  budgetKind: BudgetKind;
  amountUsd: number;
  capUsd: number;
  ledgers: SpendLedgers;
}): SpendLedgers {
  if (input.amountUsd <= 0) {
    throw new CostControlError('Harcama tutarı pozitif olmalıdır');
  }

  if (input.keyKind === 'development' && input.budgetKind === 'production') {
    throw new CostControlError('Geliştirme anahtarı üretim bütçesini harcayamaz');
  }

  if (input.keyKind === 'production' && input.budgetKind === 'development') {
    throw new CostControlError('Üretim anahtarı geliştirme bütçesine yazılamaz');
  }

  const next = input.ledgers[input.budgetKind] + input.amountUsd;
  if (next > input.capUsd) {
    throw new CostControlError('Harcama tavanı aşıldı; ücretli özellik kapatılır');
  }

  return {
    ...input.ledgers,
    [input.budgetKind]: next,
  };
}

export function paidFeaturesAllowed(input: {
  paidFeaturesEnabled: boolean;
  spentUsd: number;
  capUsd: number;
}): boolean {
  if (!input.paidFeaturesEnabled) {
    return false;
  }
  return input.spentUsd < input.capUsd;
}
