import { receiptLooksValid, type BillingStore } from '@medsight/shared';

export type IapAdapter = {
  verify: (input: { store: BillingStore; productId: string; receipt: string }) => boolean;
};

export function createMockIapAdapter(): IapAdapter {
  return {
    verify(input) {
      return receiptLooksValid(input.receipt, input.store, input.productId);
    },
  };
}
