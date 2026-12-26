export type BulkItemResult = {
  url: string;
  ok: boolean;
  reason?: string;
};

export type BulkCheckpoint = {
  processedUrls: string[];
  spentUsd: number;
};

export function runBulkIngest(
  urls: string[],
  ingest: (url: string) => { ok: boolean; reason?: string },
  options?: { budgetUsd?: number; costPerItem?: number; checkpoint?: BulkCheckpoint },
): {
  total: number;
  done: number;
  failed: number;
  errors: BulkItemResult[];
  processedUrls: string[];
  spentUsd: number;
  stopped: boolean;
  notice?: string;
} {
  const errors: BulkItemResult[] = [];
  const processed = new Set(options?.checkpoint?.processedUrls ?? []);
  let failed = 0;
  let spentUsd = options?.checkpoint?.spentUsd ?? 0;
  const cost = options?.costPerItem ?? 0.002;
  const budget = options?.budgetUsd ?? Number.POSITIVE_INFINITY;
  let stopped = false;
  for (const url of urls) {
    if (processed.has(url)) continue;
    if (spentUsd + cost > budget) {
      stopped = true;
      break;
    }
    try {
      const result = ingest(url);
      spentUsd = Number((spentUsd + cost).toFixed(4));
      processed.add(url);
      if (!result.ok) {
        failed += 1;
        errors.push({ url, ok: false, reason: result.reason ?? 'Kaynak alınamadı' });
      }
    } catch (error) {
      spentUsd = Number((spentUsd + cost).toFixed(4));
      processed.add(url);
      failed += 1;
      errors.push({ url, ok: false, reason: error instanceof Error ? error.message : 'Kaynak alınamadı' });
    }
  }
  return {
    total: urls.length,
    done: processed.size,
    failed,
    errors,
    processedUrls: [...processed],
    spentUsd,
    stopped,
    ...(stopped ? { notice: 'Bütçe aşıldı; toplu alım durdu' } : {}),
  };
}
