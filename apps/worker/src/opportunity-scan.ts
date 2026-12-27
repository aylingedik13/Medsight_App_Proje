import {
  mergeOpportunityHits,
  userVisibleScanItems,
  type OpportunitySearchHit,
} from '@medsight/shared';

export function runOpportunityScanPass(hits: OpportunitySearchHit[], nowMs = Date.now()) {
  const candidates = mergeOpportunityHits(hits, nowMs);
  return {
    candidates,
    published: userVisibleScanItems(candidates),
    blocked: candidates.filter((item) => item.status === 'blocked').length,
  };
}
