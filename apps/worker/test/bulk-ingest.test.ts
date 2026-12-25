import { describe, expect, it } from 'vitest';
import { runBulkIngest } from '../src/bulk-ingest.ts';

describe('toplu havuz alımı', () => {
  it('bir kaynağın hatası diğerlerini durdurmaz', () => {
    const urls = Array.from({ length: 12 }, (_, index) => `https://example.edu/${index}`);
    const result = runBulkIngest(urls, (url) => {
      if (url.endsWith('/4')) throw new Error('DOI çözülemedi');
      return { ok: true };
    });
    expect(result.total).toBe(12);
    expect(result.done).toBe(12);
    expect(result.failed).toBe(1);
    expect(result.errors[0]?.url).toBe('https://example.edu/4');
  });

  it('500 bağlantıda bir hata diğerlerini durdurmaz', () => {
    const urls = Array.from({ length: 500 }, (_, index) => `https://example.edu/bulk-${index}`);
    const result = runBulkIngest(urls, (url) => {
      if (url.endsWith('-250')) return { ok: false, reason: 'Lisans doğrulanamadı' };
      return { ok: true };
    });
    expect(result.total).toBe(500);
    expect(result.done).toBe(500);
    expect(result.failed).toBe(1);
  });
});
