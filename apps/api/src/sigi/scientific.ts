import {
  clipSearchExcerpt,
  detectLanguage,
  isScientificSearchHost,
  multilingualMatch,
  type SearchHit,
} from '@medsight/shared';

export type ScientificSearchAdapter = {
  search: (query: string) => Promise<SearchHit[]>;
};

const CATALOG: SearchHit[] = [
  {
    schema_version: 1,
    id: 'sci-pubmed-vagus',
    title: 'Vagus nerve anatomy education note',
    url: 'https://pubmed.ncbi.nlm.nih.gov/30000099/',
    host: 'pubmed.ncbi.nlm.nih.gov',
    excerpt: 'The vagus nerve is cranial nerve X and carries parasympathetic fibres to the thorax and abdomen.',
    year: 2021,
    journal: 'PubMed',
    license: 'public-domain',
    language: 'en',
    trustTier: 'akademik',
    unverified: false,
    linkOk: true,
    pmid: '30000099',
  },
  {
    schema_version: 1,
    id: 'sci-europepmc-vagus',
    title: 'Nervus vagus eğitim özeti',
    url: 'https://europepmc.org/article/MED/30000099',
    host: 'europepmc.org',
    excerpt: 'Nervus vagus onuncu kafa siniridir; göğüs ve karın organlarına parasempatik lif taşır.',
    year: 2021,
    journal: 'Europe PMC',
    license: 'cc-by',
    language: 'tr',
    trustTier: 'akademik',
    unverified: false,
    linkOk: true,
    pmid: '30000099',
  },
  {
    schema_version: 1,
    id: 'sci-dergipark-vagus',
    title: 'Vagus siniri hemşirelik notu',
    url: 'https://dergipark.org.tr/tr/pub/medsight/issue/1/vagus',
    host: 'dergipark.org.tr',
    excerpt: 'Vagus siniri kalp hızını yavaşlatan parasempatik etki taşır. Eğitim amaçlı özettir.',
    year: 2022,
    journal: 'DergiPark',
    license: 'cc-by',
    language: 'tr',
    trustTier: 'akademik',
    unverified: false,
    linkOk: true,
    doi: '10.0000/dergipark.vagus',
  },
  {
    schema_version: 1,
    id: 'sci-dead-link',
    title: 'Kapanmış bilimsel bağlantı',
    url: 'https://pubmed.ncbi.nlm.nih.gov/39999999/',
    host: 'pubmed.ncbi.nlm.nih.gov',
    excerpt: 'Bu kaydın bağlantısı açılmaz.',
    year: 2019,
    journal: 'PubMed',
    license: 'public-domain',
    language: 'tr',
    trustTier: 'akademik',
    unverified: false,
    linkOk: false,
    pmid: '39999999',
  },
];

export function createMockScientificAdapter(options?: { fail?: boolean }): ScientificSearchAdapter {
  return {
    async search(query: string) {
      if (options?.fail) {
        throw new Error('Bilimsel arama yanıt vermedi');
      }
      return CATALOG.filter((hit) => {
        if (!hit.linkOk || !isScientificSearchHost(hit.url)) return false;
        const hay = `${hit.title} ${hit.excerpt}`;
        return multilingualMatch(query, hay) || query.toLocaleLowerCase('tr').split(' ').some((part) => part.length > 3 && hay.toLocaleLowerCase('tr').includes(part));
      }).map((hit) => ({
        ...hit,
        excerpt: clipSearchExcerpt(hit.excerpt),
        language: hit.language ?? detectLanguage(hit.excerpt),
      }));
    },
  };
}
