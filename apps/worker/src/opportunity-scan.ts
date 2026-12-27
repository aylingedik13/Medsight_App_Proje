import type pg from 'pg';
import {
  OPPORTUNITY_SCAN_SCHEMA_VERSION,
  mergeOpportunityHits,
  opportunityScanCandidateSchema,
  userVisibleScanItems,
  type OpportunityScanCandidate,
  type OpportunitySearchHit,
} from '@medsight/shared';

type CandidateRow = {
  id: string;
  fingerprint: string;
  channel: string;
  kind: string | null;
  title: string;
  summary: string;
  source_name: string;
  source_url: string;
  official_url: string;
  source_urls: string;
  country: string;
  online: boolean;
  fee_status: string;
  deadline_at: Date | null;
  published_at: Date;
  branch: string;
  department: string;
  lang: string;
  sponsored: boolean;
  labeled_sponsored: boolean;
  content_hash: string;
  status: string;
  reasons: string;
  expired: boolean;
};

function parseJsonArray(value: string): string[] {
  const parsed: unknown = JSON.parse(value);
  if (!Array.isArray(parsed) || parsed.some((item) => typeof item !== 'string')) {
    throw new Error('Tarama kaydı okunamadı');
  }
  return parsed;
}

function candidateFromRow(row: CandidateRow): OpportunityScanCandidate {
  return opportunityScanCandidateSchema.parse({
    schema_version: OPPORTUNITY_SCAN_SCHEMA_VERSION,
    id: row.id,
    fingerprint: row.fingerprint,
    channel: row.channel,
    kind: row.kind,
    title: row.title,
    summary: row.summary,
    sourceName: row.source_name,
    sourceUrl: row.source_url,
    officialUrl: row.official_url,
    sourceUrls: parseJsonArray(row.source_urls),
    country: row.country,
    online: row.online,
    feeStatus: row.fee_status,
    deadlineAt: row.deadline_at ? row.deadline_at.toISOString() : null,
    publishedAt: row.published_at.toISOString(),
    branch: row.branch,
    department: row.department,
    lang: row.lang,
    sponsored: row.sponsored,
    labeledSponsored: row.labeled_sponsored,
    contentHash: row.content_hash,
    status: row.status,
    reasons: parseJsonArray(row.reasons),
    expired: row.expired,
  });
}

export function runOpportunityScanPass(hits: OpportunitySearchHit[], nowMs = Date.now()) {
  const candidates = mergeOpportunityHits(hits, nowMs);
  return {
    candidates,
    published: userVisibleScanItems(candidates),
    blocked: candidates.filter((item) => item.status === 'blocked').length,
  };
}

export async function readOpportunityScanPool(pool: pg.Pool) {
  const result = await pool.query<CandidateRow>('SELECT * FROM opportunity_scan_candidates');
  const candidates = result.rows.map(candidateFromRow);
  return {
    candidates,
    published: userVisibleScanItems(candidates),
    blocked: candidates.filter((item) => item.status === 'blocked').length,
  };
}
