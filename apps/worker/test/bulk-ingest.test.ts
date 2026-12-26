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

  it('kesilirse kaldığı yerden devam eder', () => {
    const urls = ['https://example.edu/a', 'https://example.edu/b', 'https://example.edu/c'];
    const first = runBulkIngest(urls.slice(0, 1), () => ({ ok: true }));
    const resumed = runBulkIngest(urls, () => ({ ok: true }), { checkpoint: first });
    expect(resumed.processedUrls).toEqual(urls);
    expect(resumed.done).toBe(3);
  });

  it('bütçe aşılınca iş durur', () => {
    const urls = ['https://example.edu/a', 'https://example.edu/b', 'https://example.edu/c'];
    const result = runBulkIngest(urls, () => ({ ok: true }), { budgetUsd: 0.003, costPerItem: 0.002 });
    expect(result.stopped).toBe(true);
    expect(result.notice).toMatch(/Bütçe aşıldı/);
    expect(result.done).toBe(1);
  });
});
