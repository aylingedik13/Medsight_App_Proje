import { runPoolQualityPass, SIGI_SCHEMA_VERSION, type PoolRefreshResult } from '@medsight/shared';
import type { CatalogRecord } from './catalog.ts';

export type HourlyCheckResult = {
  checked: number;
  flagged: string[];
  contradictions: string[];
  duplicates: string[];
};

export function applyQualityFlags(records: CatalogRecord[], now = Date.now()): HourlyCheckResult {
  const pass = runPoolQualityPass(records, now);
  for (const record of records) {
    const flags = record.scope === 'kisisel' ? [] : (pass.flagsById[record.id] ?? []);
    record.qualityFlags = flags;
    record.flagged = flags.length > 0;
    record.lastCheckedAt = now;
  }
  return {
    checked: records.length,
    flagged: pass.flagged,
    contradictions: pass.contradictions,
    duplicates: pass.duplicates,
  };
}

export function runHourlySourceCheck(records: CatalogRecord[], now = Date.now()): HourlyCheckResult {
  return applyQualityFlags(records, now);
}

export function refreshReferenceData(records: CatalogRecord[], now = Date.now()): PoolRefreshResult {
  const result = applyQualityFlags(records, now);
  for (const record of records) {
    record.updatedAt = now;
  }
  return {
    schema_version: SIGI_SCHEMA_VERSION,
    checked: result.checked,
    flagged: result.flagged,
    contradictions: result.contradictions,
    duplicates: result.duplicates,
    refreshedAt: now,
  };
}
