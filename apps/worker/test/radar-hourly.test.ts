import { describe, expect, it } from 'vitest';
import { seedRadarCatalog } from '@medsight/shared';
import { runRadarHourlyScan } from '../src/radar-hourly.ts';

describe('Faz 18 saatlik radar taraması', () => {
  it('tekrarları ayıklar ve doğrulanmayanı düşürür', () => {
    const result = runRadarHourlyScan(seedRadarCatalog, Date.parse('2026-12-26T12:00:00.000Z'));
    expect(result.published.some((item) => item.id === 'news-tr-hygiene-dup')).toBe(false);
    expect(result.published.some((item) => item.id === 'news-unverified')).toBe(false);
    expect(result.published.some((item) => item.id === 'news-unlabeled-ad')).toBe(false);
    expect(result.published.length).toBeGreaterThan(0);
    expect(result.dropped).toBeGreaterThan(0);
  });
});
