import type { CatalogRecord } from './catalog.ts';

export type HourlyCheckResult = {
  checked: number;
  flagged: string[];
  contradictions: string[];
};

export function runHourlySourceCheck(records: CatalogRecord[], now = Date.now()): HourlyCheckResult {
  const flagged: string[] = [];
  const year = new Date(now).getUTCFullYear();
  for (const record of records) {
    const stale = record.year > year || record.year < 1900;
    const broken = !record.url.startsWith('https://') || record.linkOk === false;
    if (record.retracted || stale || broken) {
      record.flagged = true;
      flagged.push(record.id);
    }
  }

  const contradictions: string[] = [];
  const approved = records.filter((record) => record.status === 'onayli' && record.scope === 'genel');
  for (let i = 0; i < approved.length; i += 1) {
    for (let j = i + 1; j < approved.length; j += 1) {
      const left = approved[i];
      const right = approved[j];
      if (!left || !right) continue;
      if (left.topic === right.topic && left.excerpt !== right.excerpt && left.doi !== right.doi) {
        left.flagged = true;
        right.flagged = true;
        contradictions.push(`${left.id}:${right.id}`);
      }
    }
  }

  return { checked: records.length, flagged, contradictions };
}
