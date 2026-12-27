import { describe, expect, it } from 'vitest';
import {
  buildOpportunityScanQueries,
  classifyNewsOrOpportunity,
  mergeOpportunityHits,
  shouldRunOpportunityScan,
  userVisibleScanItems,
  verifyOpportunityHit,
  type OpportunitySearchHit,
} from '../src/opportunity-scan.ts';

const now = Date.parse('2026-12-27T12:00:00.000Z');

function hit(overrides: Partial<OpportunitySearchHit> = {}): OpportunitySearchHit {
  return {
    schema_version: 1,
    providerId: 'mock-a',
    title: 'Hemşirelik yaz bursu',
    summary: 'Başvuru için son tarih vardır.',
    sourceName: 'YÖK',
    sourceUrl: 'https://www.yok.gov.tr/burs',
    officialUrl: 'https://www.yok.gov.tr/burs',
    country: 'TR',
    online: false,
    feeStatus: 'free',
    deadlineAt: '2027-03-01T21:00:00.000Z',
    publishedAt: '2026-12-20T08:00:00.000Z',
    branch: 'nursing',
    department: 'student',
    lang: 'tr',
    kindHint: 'burs',
    sponsored: false,
    labeledSponsored: false,
    ...overrides,
  };
}

describe('Faz 21 Ek 2 tarama kuralları', () => {
  it('başvuru veya son tarih varsa fırsat, yoksa haber sayar', () => {
    expect(classifyNewsOrOpportunity({ title: 'Burs', summary: 'Son tarih 1 Mart', deadlineAt: null })).toBe('opportunity');
    expect(classifyNewsOrOpportunity({ title: 'Aşı haberi', summary: 'Sağlık bakanlığı duyurdu', deadlineAt: null })).toBe(
      'news',
    );
    expect(classifyNewsOrOpportunity({ title: 'Kongre', summary: 'Kayıt açık', deadlineAt: '2027-01-01T00:00:00.000Z' })).toBe(
      'opportunity',
    );
  });

  it('resmi kaydı doğrular, para isteyen ve predatory kaydı durdurur', () => {
    const clean = verifyOpportunityHit(hit(), now);
    expect(clean.status).toBe('verified_pending');
    const paid = verifyOpportunityHit(hit({ feeStatus: 'paid', summary: 'Kayıt için ödeme yap' }), now);
    expect(paid.status).toBe('blocked');
    const predatory = verifyOpportunityHit(
      hit({
        title: 'Hızlı kongre',
        summary: 'Guaranteed acceptance, publication fee',
        sourceName: 'Unknown Press',
        sourceUrl: 'https://fast-congress.example/call',
        officialUrl: 'https://fast-congress.example/call',
        kindHint: 'konferans',
      }),
      now,
    );
    expect(predatory.status).toBe('blocked');
  });

  it('aynı fırsatı iki kaynaktan tek karta indirir ve tam metni keser', () => {
    const merged = mergeOpportunityHits(
      [
        hit({ summary: `${'Uzun özet '.repeat(40)} başvuru`, providerId: 'mock-a' }),
        hit({
          providerId: 'mock-b',
          sourceUrl: 'https://www.tubitak.gov.tr/burs',
          officialUrl: 'https://www.tubitak.gov.tr/burs',
        }),
      ],
      now,
    );
    expect(merged).toHaveLength(1);
    expect(merged[0]?.sourceUrls).toHaveLength(2);
    expect((merged[0]?.summary.length ?? 0) <= 240).toBe(true);
    expect(merged[0]?.summary.includes('tam metin gizli')).toBe(false);
  });

  it('onaylanmamış kaydı kullanıcı listesine almaz', () => {
    const merged = mergeOpportunityHits([hit()], now);
    expect(userVisibleScanItems(merged)).toHaveLength(0);
    const approved = merged.map((item) => ({ ...item, status: 'approved' as const }));
    expect(userVisibleScanItems(approved)).toHaveLength(1);
  });

  it('sorgular bölüm, branş ve TR/EN kategorileri kapsar', () => {
    const queries = buildOpportunityScanQueries({ branch: 'nursing', department: 'student' });
    expect(queries.some((item) => item.includes('burs'))).toBe(true);
    expect(queries.some((item) => item.includes('scholarship'))).toBe(true);
    expect(queries.some((item) => item.includes('hackathon'))).toBe(true);
    expect(queries.some((item) => item.includes('sağlık haberleri'))).toBe(true);
  });

  it('varsayılan sıklıkta erken taramayı çalıştırmaz', () => {
    expect(shouldRunOpportunityScan({ nowMs: now, lastScanAt: null, scansPerDay: 2 })).toBe(true);
    expect(shouldRunOpportunityScan({ nowMs: now, lastScanAt: now - 60_000, scansPerDay: 2 })).toBe(false);
    expect(shouldRunOpportunityScan({ nowMs: now, lastScanAt: now - 13 * 60 * 60 * 1000, scansPerDay: 2 })).toBe(true);
  });
});
