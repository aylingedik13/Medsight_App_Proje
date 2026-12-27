import { randomUUID } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import pg from 'pg';
import { readOpportunityScanPool, runOpportunityScanPass } from '../src/opportunity-scan.ts';

const databaseUrl = process.env.DATABASE_URL ?? 'postgresql://medsight:medsight@localhost:5432/medsight';

describe('Faz 21 Ek 2 işçi tarama geçişi', () => {
  it('adayları doğrular ve onaylanmamışı yayınlamaz', () => {
    const result = runOpportunityScanPass(
      [
        {
          schema_version: 1,
          providerId: 'mock-official',
          title: 'Hemşirelik yaz bursu',
          summary: 'Başvuru için son tarih vardır.',
          sourceName: 'YÖK',
          sourceUrl: 'https://www.yok.gov.tr/firsat/hemsirelik-burs',
          officialUrl: 'https://www.yok.gov.tr/firsat/hemsirelik-burs',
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
        },
        {
          schema_version: 1,
          providerId: 'mock-shadow',
          title: 'Hızlı kabul kongresi',
          summary: 'Guaranteed acceptance, publication fee',
          sourceName: 'Unknown Congress Ltd',
          sourceUrl: 'https://fast-congress.example/call',
          officialUrl: 'https://fast-congress.example/call',
          country: 'US',
          online: true,
          feeStatus: 'paid',
          deadlineAt: '2027-06-01T00:00:00.000Z',
          publishedAt: '2026-12-16T08:00:00.000Z',
          branch: 'medicine',
          department: 'student',
          lang: 'en',
          kindHint: 'konferans',
          sponsored: false,
          labeledSponsored: false,
        },
      ],
      Date.parse('2026-12-27T12:00:00.000Z'),
    );
    expect(result.candidates.length).toBe(2);
    expect(result.published).toHaveLength(0);
    expect(result.blocked).toBeGreaterThan(0);
  });

  describe('kalıcı havuz', () => {
    const pools: pg.Pool[] = [];
    const fingerprints: string[] = [];

    afterEach(async () => {
      if (fingerprints.length > 0 && pools[0]) {
        await pools[0].query('DELETE FROM opportunity_scan_candidates WHERE fingerprint = ANY($1::text[])', [fingerprints]);
      }
      fingerprints.length = 0;
      await Promise.all(pools.splice(0).map((pool) => pool.end()));
    });

    it('saatlik geçiş gerçek havuzu okur ve onaylanmamışı yayınlamaz', async () => {
      const pool = new pg.Pool({ connectionString: databaseUrl, max: 2 });
      pools.push(pool);
      const suffix = randomUUID().slice(0, 8);
      const fingerprint = `worker-fp-${suffix}`;
      fingerprints.push(fingerprint);
      await pool.query(
        `INSERT INTO opportunity_scan_candidates (
          id, fingerprint, channel, kind, title, summary, source_name, source_url, official_url, source_urls,
          country, online, fee_status, deadline_at, published_at, branch, department, lang, sponsored,
          labeled_sponsored, content_hash, status, reasons, expired
        ) VALUES (
          $1,$2,'opportunity','burs',$3,'Başvuru için son tarih vardır.','YÖK',$4,$4,$5,
          'TR', false, 'free', $6, $7, 'nursing', 'student', 'tr', false,
          false, $8, 'verified_pending', '[]', false
        )`,
        [
          `worker-${suffix}`,
          fingerprint,
          `İşçi havuz ${suffix}`,
          `https://www.yok.gov.tr/firsat/worker-${suffix}`,
          JSON.stringify([`https://www.yok.gov.tr/firsat/worker-${suffix}`]),
          '2027-03-01T21:00:00.000Z',
          '2026-12-20T08:00:00.000Z',
          `worker-hash-${suffix}`,
        ],
      );

      const reader = new pg.Pool({ connectionString: databaseUrl, max: 2 });
      pools.push(reader);
      const result = await readOpportunityScanPool(reader);
      expect(result.candidates.some((item) => item.fingerprint === fingerprint)).toBe(true);
      expect(result.published.some((item) => item.fingerprint === fingerprint)).toBe(false);
    });
  });
});
