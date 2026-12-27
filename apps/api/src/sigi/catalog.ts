import type {
  Citation,
  PoolOrigin,
  PoolQualityFlag,
  PoolScope,
  PoolStatus,
  RagBranch,
  SourceKind,
} from '@medsight/shared';
import { multilingualMatch, SIGI_SCHEMA_VERSION } from '@medsight/shared';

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
  sourceKind: SourceKind;
  branch: RagBranch;
  metadataOnly: boolean;
  language: 'tr' | 'en';
  trustTier: 'resmi_kurum' | 'akademik' | 'diger';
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
    language: record.language,
  };
}

export function toCitationForLocale(record: CatalogRecord, locale: 'tr' | 'en'): Citation {
  const citation = toCitation(record);
  if (locale !== record.language) {
    citation.translationLabel = locale === 'tr' ? 'Çeviri özeti' : 'Translation summary';
  }
  return citation;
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
      sourceKind: 'bilgi_karti',
      branch: 'nursing',
      metadataOnly: false,
      language: 'tr',
      trustTier: 'akademik',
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
      sourceKind: 'bilgi_karti',
      branch: 'nursing',
      metadataOnly: false,
      language: 'tr',
      trustTier: 'akademik',
      updatedAt: now,
    },
    {
      id: 'src-heart-chambers-en',
      schemaVersion: SIGI_SCHEMA_VERSION,
      title: 'Heart chambers teaching note',
      journal: 'MEDSIGHT izinli katalog',
      year: 2019,
      doi: '10.0000/medsight.catalog.heart-chambers-en',
      pmid: '30000004',
      url: 'https://example.edu/medsight/heart-chambers-en',
      license: 'cc-by',
      excerpt: 'The heart has four chambers: right atrium, right ventricle, left atrium, and left ventricle.',
      topic: 'heart',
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
      sourceKind: 'bilgi_karti',
      branch: 'nursing',
      metadataOnly: false,
      language: 'en',
      trustTier: 'akademik',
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
      sourceKind: 'bilgi_karti',
      branch: 'nursing',
      metadataOnly: false,
      language: 'tr',
      trustTier: 'akademik',
      updatedAt: now,
    },
  ];
}

export function searchableRecords(records: CatalogRecord[], userId?: string): CatalogRecord[] {
  return records.filter((record) => {
    if (record.retracted || !record.linkOk || record.flagged || record.metadataOnly) {
      return false;
    }
    if (record.status === 'onayli' && record.scope === 'genel') {
      return true;
    }
    return Boolean(userId) && record.scope === 'kisisel' && record.ownerId === userId;
  });
}

export function searchCatalog(records: CatalogRecord[], query: string, limit: number, userId?: string): CatalogRecord[] {
  const needle = query.toLocaleLowerCase('tr');
  return searchableRecords(records, userId)
    .filter((record) => {
      const hay = `${record.title} ${record.excerpt} ${record.topic}`;
      return multilingualMatch(query, hay) || needle.split(' ').some((part) => part.length > 2 && hay.toLocaleLowerCase('tr').includes(part));
    })
    .slice(0, limit);
}

export function findByCitation(
  records: CatalogRecord[],
  citation: { id?: string | undefined; doi?: string | undefined; pmid?: string | undefined; title: string; year: number },
): CatalogRecord | undefined {
  return records.find((record) => {
    if (citation.id && record.id === citation.id) return true;
    const doiOk = citation.doi ? record.doi.toLowerCase() === citation.doi.toLowerCase() : true;
    const pmidOk = citation.pmid ? record.pmid === citation.pmid : true;
    const hasId = Boolean(citation.doi || citation.pmid);
    return hasId && doiOk && pmidOk && record.title === citation.title && record.year === citation.year;
  });
}
