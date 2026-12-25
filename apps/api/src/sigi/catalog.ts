import type { Citation, PoolOrigin, PoolQualityFlag, PoolScope, PoolStatus } from '@medsight/shared';
import { SIGI_SCHEMA_VERSION } from '@medsight/shared';

export type CatalogRecord = {
  id: string;
  schemaVersion: number;
  title: string;
  journal: string;
  year: number;
  doi: string;
  pmid: string;
  url: string;
  license: string;
  excerpt: string;
  topic: string;
  status: PoolStatus;
  scope: PoolScope;
  origin: PoolOrigin;
  ownerId: string | null;
  retracted: boolean;
  linkOk: boolean;
  flagged: boolean;
  qualityFlags: PoolQualityFlag[];
  reviewNote: string | null;
  lastCheckedAt: number;
  updatedAt: number;
};

export function toCitation(record: CatalogRecord): Citation {
  return {
    schema_version: SIGI_SCHEMA_VERSION,
    id: record.id,
    title: record.title,
    journal: record.journal,
    year: record.year,
    ...(record.doi ? { doi: record.doi } : {}),
    ...(record.pmid ? { pmid: record.pmid } : {}),
    url: record.url,
    license: record.license,
    poolLabel: 'Ortak havuz',
  };
}

export function seedCatalog(now = Date.now()): CatalogRecord[] {
  return [
    {
      id: 'src-brachial-roots',
      schemaVersion: SIGI_SCHEMA_VERSION,
      title: 'Brakiyal pleksus kökleri eğitim notu',
      journal: 'MEDSIGHT izinli katalog',
      year: 2020,
      doi: '10.0000/medsight.catalog.brachial-plexus',
      pmid: '30000001',
      url: 'https://example.edu/medsight/brachial-plexus',
      license: 'cc-by',
      excerpt:
        'Brakiyal pleksus C5–T1 spinal sinir köklerinden oluşur. Kökler üst, orta ve alt gövdeleri oluşturur.',
      topic: 'brakiyal pleksus',
      status: 'onayli',
      scope: 'genel',
      origin: 'seed',
      ownerId: null,
      retracted: false,
      linkOk: true,
      flagged: false,
      qualityFlags: [],
      reviewNote: null,
      lastCheckedAt: now,
      updatedAt: now,
    },
    {
      id: 'src-heart-chambers',
      schemaVersion: SIGI_SCHEMA_VERSION,
      title: 'Kalp odacıkları eğitim notu',
      journal: 'MEDSIGHT izinli katalog',
      year: 2019,
      doi: '10.0000/medsight.catalog.heart-chambers',
      pmid: '30000002',
      url: 'https://example.edu/medsight/heart-chambers',
      license: 'cc-by',
      excerpt: 'Kalp dört odacıktan oluşur: sağ atriyum, sağ ventrikül, sol atriyum ve sol ventrikül.',
      topic: 'kalp',
      status: 'onayli',
      scope: 'genel',
      origin: 'seed',
      ownerId: null,
      retracted: false,
      linkOk: true,
      flagged: false,
      qualityFlags: [],
      reviewNote: null,
      lastCheckedAt: now,
      updatedAt: now,
    },
    {
      id: 'src-pending-hidden',
      schemaVersion: SIGI_SCHEMA_VERSION,
      title: 'İnceleme bekleyen kayıt',
      journal: 'MEDSIGHT izinli katalog',
      year: 2021,
      doi: '10.0000/medsight.catalog.pending',
      pmid: '30000003',
      url: 'https://example.edu/medsight/pending',
      license: 'cc-by',
      excerpt: 'Bu kayıt onaylanmadan Sigi yanıtında kullanılmaz.',
      topic: 'bekleyen',
      status: 'inceleme_bekliyor',
      scope: 'genel',
      origin: 'seed',
      ownerId: null,
      retracted: false,
      linkOk: true,
      flagged: false,
      qualityFlags: [],
      reviewNote: null,
      lastCheckedAt: now,
      updatedAt: now,
    },
  ];
}

export function searchableRecords(records: CatalogRecord[]): CatalogRecord[] {
  return records.filter(
    (record) =>
      record.status === 'onayli' &&
      record.scope === 'genel' &&
      !record.retracted &&
      record.linkOk &&
      !record.flagged,
  );
}

export function searchCatalog(records: CatalogRecord[], query: string, limit: number): CatalogRecord[] {
  const needle = query.toLocaleLowerCase('tr');
  return searchableRecords(records)
    .filter((record) => {
      const hay = `${record.title} ${record.excerpt} ${record.topic}`.toLocaleLowerCase('tr');
      return needle.split(' ').some((part) => part.length > 2 && hay.includes(part));
    })
    .slice(0, limit);
}

export function findByCitation(
  records: CatalogRecord[],
  citation: { doi?: string | undefined; pmid?: string | undefined; title: string; year: number },
): CatalogRecord | undefined {
  return records.find((record) => {
    const doiOk = citation.doi ? record.doi.toLowerCase() === citation.doi.toLowerCase() : true;
    const pmidOk = citation.pmid ? record.pmid === citation.pmid : true;
    const hasId = Boolean(citation.doi || citation.pmid);
    return hasId && doiOk && pmidOk && record.title === citation.title && record.year === citation.year;
  });
}
