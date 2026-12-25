import { describe, expect, it } from 'vitest';
import { createCostService } from '../src/privacy/cost-service.ts';

describe('maliyet bildirimleri', () => {
  it('tavanın %50, %80 ve %100 eşiklerinde yönetici bildirimi üretir', async () => {
    const cost = createCostService({
      appEnv: 'development',
      paidFeaturesEnabled: true,
      capUsd: 1,
    });
    for (let i = 0; i < 5; i += 1) {
      await cost.runPaidCall({
        userId: 'u1',
        actorPseudonym: 'abcd',
        kind: 'model',
        amountUsd: 0.1,
        execute: async () => true,
      });
    }
    expect(cost.alerts().map((item) => item.threshold)).toContain(50);
    for (let i = 0; i < 3; i += 1) {
      await cost.runPaidCall({
        userId: 'u1',
        actorPseudonym: 'abcd',
        kind: 'model',
        amountUsd: 0.1,
        execute: async () => true,
      });
    }
    expect(cost.alerts().map((item) => item.threshold)).toEqual(expect.arrayContaining([50, 80]));
    await expect(
      cost.runPaidCall({
        userId: 'u1',
        actorPseudonym: 'abcd',
        kind: 'model',
        amountUsd: 0.3,
        execute: async () => true,
      }),
    ).rejects.toThrow(/Ücretli özellik kotası doldu/);
    expect(cost.alerts().map((item) => item.threshold)).toContain(100);
    expect(cost.paidFeaturesOpen()).toBe(false);
  });
});
