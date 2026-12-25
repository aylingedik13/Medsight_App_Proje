import { describe, expect, it } from 'vitest';
import { poolApproveSchema } from '../src/sigi.ts';
import {
  findPoolContradictions,
  findPoolDuplicates,
  inspectPoolRecord,
  poolAuditListSchema,
  runPoolQualityPass,
  type PoolQualityRecord,
} from '../src/pool-quality.ts';

function record(overrides: Partial<PoolQualityRecord> = {}): PoolQualityRecord {
  return {
    id: 'a',
    title: 'Kalp',
    excerpt: 'Kalp dört odacıktan oluşur.',
    topic: 'kalp',
    doi: '10.0000/medsight.catalog.heart',
    pmid: '30000002',
    url: 'https://example.edu/heart',
    license: 'cc-by',
    year: 2019,
    status: 'onayli',
    scope: 'genel',
    retracted: false,
    linkOk: true,
    ...overrides,
  };
}

describe('havuz kalite denetimi', () => {
  it('kırık bağlantı, geri çekilme ve eksik kimliği işaretler', () => {
    expect(inspectPoolRecord(record({ url: 'http://example.edu/heart' }))).toContain('broken_link');
    expect(inspectPoolRecord(record({ retracted: true }))).toContain('retracted');
    expect(inspectPoolRecord(record({ doi: '', pmid: '' }))).toContain('missing_citation_id');
  });

  it('aynı DOI çift kayıt sayılır', () => {
    const pairs = findPoolDuplicates([
      record({ id: 'left' }),
      record({ id: 'right', title: 'Kalp kopya' }),
    ]);
    expect(pairs).toEqual(['left:right']);
  });

  it('aynı konuda farklı onaylı alıntılar çelişki sayılır', () => {
    const pairs = findPoolContradictions([
      record({ id: 'left' }),
      record({
        id: 'right',
        doi: '10.0000/medsight.catalog.heart-alt',
        excerpt: 'Kalp üç odacıktan oluşur.',
      }),
    ]);
    expect(pairs).toEqual(['left:right']);
  });

  it('inceleme bekleyen kayıt çelişki taramasına girmez', () => {
    const pairs = findPoolContradictions([
      record({ id: 'left' }),
      record({
        id: 'pending',
        status: 'inceleme_bekliyor',
        doi: '10.0000/other',
        excerpt: 'Farklı ifade',
      }),
    ]);
    expect(pairs).toEqual([]);
  });

  it('inceleme kararı gerekçe ister', () => {
    expect(
      poolApproveSchema.safeParse({ schema_version: 1, recordId: 'cand-1', decision: 'onayli' }).success,
    ).toBe(false);
    expect(
      poolApproveSchema.safeParse({
        schema_version: 1,
        recordId: 'cand-1',
        decision: 'reddedildi',
        reason: 'Kaynak yetersiz',
      }).success,
    ).toBe(true);
  });

  it('denetim listesi şeması olayları doğrular', () => {
    expect(
      poolAuditListSchema.safeParse({
        schema_version: 1,
        events: [
          {
            schema_version: 1,
            id: 'aud-1',
            at: 1,
            actorPseudonym: 'abcd',
            action: 'pool.review',
            detail: 'cand-1:onayli:Kaynak uygun',
          },
        ],
      }).success,
    ).toBe(true);
  });

  it('kalite geçişi işaretli kimlikleri döner', () => {
    const result = runPoolQualityPass([
      record({ id: 'ok' }),
      record({ id: 'bad', url: 'http://example.edu/bad', doi: '10.0000/other', pmid: '30000999' }),
    ]);
    expect(result.flagged).toContain('bad');
    expect(result.flagged).not.toContain('ok');
  });
});
