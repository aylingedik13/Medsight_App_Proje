import type { OpportunityScanCandidate, OpportunityScanSettings, OpportunityScanStopReason } from '@medsight/shared';

export type OpportunityScanStopRecord = {
  at: number;
  reason: OpportunityScanStopReason;
  detail: string;
};

export type OpportunityScanPersistedState = {
  settings: OpportunityScanSettings;
  lastScanAt: number | null;
  spentTodayUsd: number;
  spentMonthUsd: number;
  lastStop: OpportunityScanStopRecord | null;
};

export type OpportunityScanStore = {
  listCandidates: () => Promise<OpportunityScanCandidate[]>;
  upsertCandidates: (items: OpportunityScanCandidate[]) => Promise<void>;
  loadState: () => Promise<OpportunityScanPersistedState | null>;
  saveState: (state: OpportunityScanPersistedState) => Promise<void>;
};

export function createMemoryOpportunityScanStore(): OpportunityScanStore {
  const candidates = new Map<string, OpportunityScanCandidate>();
  let state: OpportunityScanPersistedState | null = null;
  return {
    async listCandidates() {
      return [...candidates.values()].map((item) => ({ ...item, sourceUrls: [...item.sourceUrls], reasons: [...item.reasons] }));
    },
    async upsertCandidates(items) {
      for (const item of items) {
        candidates.set(item.fingerprint, { ...item, sourceUrls: [...item.sourceUrls], reasons: [...item.reasons] });
      }
    },
    async loadState() {
      return state
        ? {
            ...state,
            settings: { ...state.settings },
            lastStop: state.lastStop ? { ...state.lastStop } : null,
          }
        : null;
    },
    async saveState(next) {
      state = {
        ...next,
        settings: { ...next.settings },
        lastStop: next.lastStop ? { ...next.lastStop } : null,
      };
    },
  };
}
