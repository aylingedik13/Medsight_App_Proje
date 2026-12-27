import { randomUUID } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import { userVisibleScanItems, type OpportunityScanCandidate } from '@medsight/shared';
import { createDatabasePool } from '../src/db.ts';
import { createPostgresOpportunityScanStore } from '../src/opportunity-scan/postgres-store.ts';
import { createMemoryOpportunityScanStore } from '../src/opportunity-scan/store.ts';

const databaseUrl = process.env.DATABASE_URL ?? 'postgresql://medsight:medsight@localhost:5432/medsight';

function candidate(suffix: string, status: OpportunityScanCandidate['status'] = 'verified_pending'): OpportunityScanCandidate {
  return {
    schema_version: 1,
    id: `scan-${suffix}`,
    fingerprint: `fp-${suffix}`,
    channel: 'opportunity',
    kind: 'burs',
    title: `Kalıcı tarama ${suffix}`,
    summary: 'Başvuru için son tarih vardır.',
    sourceName: 'YÖK',
    sourceUrl: `https://www.yok.gov.tr/firsat/${suffix}`,
    officialUrl: `https://www.yok.gov.tr/firsat/${suffix}`,
    sourceUrls: [`https://www.yok.gov.tr/firsat/${suffix}`],
    country: 'TR',
    online: false,
    feeStatus: 'free',
    deadlineAt: '2027-03-01T21:00:00.000Z',
    publishedAt: '2026-12-20T08:00:00.000Z',
    branch: 'nursing',
    department: 'student',
    lang: 'tr',
    sponsored: false,
    labeledSponsored: false,
    contentHash: `hash-${suffix}`,
    status,
    reasons: [],
    expired: false,
  };
}

describe('postgres tarama deposu', () => {
  const pools: Array<ReturnType<typeof createDatabasePool>> = [];
  const fingerprints: string[] = [];

  afterEach(async () => {
    if (fingerprints.length > 0 && pools[0]) {
      await pools[0].query('DELETE FROM opportunity_scan_candidates WHERE fingerprint = ANY($1::text[])', [fingerprints]);
    }
    fingerprints.length = 0;
    await Promise.all(pools.splice(0).map((pool) => pool.end()));
  });

  it('bellek deposu test yedeği olarak kaydı tutar', async () => {
    const store = createMemoryOpportunityScanStore();
    const item = candidate('memory');
    await store.upsertCandidates([item]);
    const listed = await store.listCandidates();
    expect(listed.some((row) => row.fingerprint === item.fingerprint)).toBe(true);
  });

  it('kayıt Postgres’te kalır ve yeni depo aynı adayı okur', async () => {
    const pool = createDatabasePool(databaseUrl);
    pools.push(pool);
    const suffix = randomUUID().slice(0, 8);
    const item = candidate(suffix);
    fingerprints.push(item.fingerprint);
    const store = await createPostgresOpportunityScanStore(pool);
    await store.upsertCandidates([item]);

    const restarted = await createPostgresOpportunityScanStore(pool);
    const listed = await restarted.listCandidates();
    expect(listed.some((row) => row.id === item.id && row.title === item.title)).toBe(true);
    expect(userVisibleScanItems(listed.filter((row) => row.fingerprint === item.fingerprint))).toHaveLength(0);
  });

  it('iki süreç aynı havuzu görür; onaylı kayıt yayın listesine girer', async () => {
    const writerPool = createDatabasePool(databaseUrl);
    const readerPool = createDatabasePool(databaseUrl);
    pools.push(writerPool, readerPool);
    const suffix = randomUUID().slice(0, 8);
    const pending = candidate(suffix);
    fingerprints.push(pending.fingerprint);
    const writer = await createPostgresOpportunityScanStore(writerPool);
    await writer.upsertCandidates([pending]);

    const reader = await createPostgresOpportunityScanStore(readerPool);
    const before = await reader.listCandidates();
    expect(before.some((row) => row.fingerprint === pending.fingerprint)).toBe(true);
    expect(userVisibleScanItems(before.filter((row) => row.fingerprint === pending.fingerprint))).toHaveLength(0);

    await writer.upsertCandidates([{ ...pending, status: 'approved' }]);
    const after = await reader.listCandidates();
    const visible = userVisibleScanItems(after.filter((row) => row.fingerprint === pending.fingerprint));
    expect(visible).toHaveLength(1);
    expect(visible[0]?.title).toBe(pending.title);
  });
});
