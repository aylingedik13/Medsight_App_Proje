export type BulkItemResult = {
  url: string;
  ok: boolean;
  reason?: string;
};

export function runBulkIngest(
  urls: string[],
  ingest: (url: string) => { ok: boolean; reason?: string },
): { total: number; done: number; failed: number; errors: BulkItemResult[] } {
  const errors: BulkItemResult[] = [];
  let failed = 0;
  for (const url of urls) {
    try {
      const result = ingest(url);
      if (!result.ok) {
        failed += 1;
        errors.push({ url, ok: false, reason: result.reason ?? 'Kaynak alınamadı' });
      }
    } catch (error) {
      failed += 1;
      errors.push({ url, ok: false, reason: error instanceof Error ? error.message : 'Kaynak alınamadı' });
    }
  }
  return { total: urls.length, done: urls.length, failed, errors };
}
