import { detectLanguage, type SourceLanguage, type TrustTier } from '@medsight/shared';

export type HarvestRecord = {
  title: string;
  url: string;
  doi?: string;
  pmid?: string;
  license: string;
  journal: string;
  year: number;
  date: string;
  fullText?: string;
  language: SourceLanguage;
  trustTier: TrustTier;
  paywalled?: boolean;
  fail?: boolean;
};

const PMC_OA: HarvestRecord[] = [
  {
    title: 'Heart chambers open access note',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC0000001/',
    doi: '10.0000/pmc.heart-chambers',
    pmid: '31000001',
    license: 'cc-by',
    journal: 'PMC OA',
    year: 2021,
    date: '2021-03-01',
    fullText: 'The heart has four chambers: right atrium, right ventricle, left atrium and left ventricle.',
    language: 'en',
    trustTier: 'akademik',
  },
  {
    title: 'Heart chambers duplicate Europe copy',
    url: 'https://europepmc.org/article/PMC/PMC0000001',
    doi: '10.0000/pmc.heart-chambers',
    pmid: '31000001',
    license: 'cc-by',
    journal: 'Europe PMC',
    year: 2021,
    date: '2021-03-01',
    fullText: 'The heart has four chambers: right atrium, right ventricle, left atrium and left ventricle.',
    language: 'en',
    trustTier: 'akademik',
  },
];

const GUIDELINES: HarvestRecord[] = [
  {
    title: 'WHO heart anatomy education card',
    url: 'https://www.who.int/publications/medsight-heart',
    doi: '10.0000/who.heart',
    license: 'cc-by',
    journal: 'WHO',
    year: 2022,
    date: '2022-01-01',
    fullText: 'The heart pumps blood using four chambers.',
    language: 'en',
    trustTier: 'resmi_kurum',
  },
  {
    title: 'CDC infection control education card',
    url: 'https://www.cdc.gov/infection-control/medsight',
    doi: '10.0000/cdc.infection',
    license: 'public-domain',
    journal: 'CDC',
    year: 2022,
    date: '2022-02-01',
    fullText: 'Hand hygiene reduces infection spread in care settings.',
    language: 'en',
    trustTier: 'resmi_kurum',
  },
  {
    title: 'NIH nursing education card',
    url: 'https://www.nih.gov/health/medsight-nursing',
    doi: '10.0000/nih.nursing',
    license: 'public-domain',
    journal: 'NIH',
    year: 2022,
    date: '2022-03-01',
    fullText: 'Nursing education uses verified anatomy sources.',
    language: 'en',
    trustTier: 'resmi_kurum',
  },
  {
    title: 'Sağlık Bakanlığı kalp eğitim kartı',
    url: 'https://www.saglik.gov.tr/medsight-kalp',
    doi: '10.0000/saglik.kalp',
    license: 'official-open',
    journal: 'T.C. Sağlık Bakanlığı',
    year: 2023,
    date: '2023-01-01',
    fullText: 'Kalp dört odacıktan oluşur ve eğitim amaçlı anlatılır.',
    language: 'tr',
    trustTier: 'resmi_kurum',
  },
  {
    title: 'OpenStax anatomy heart chapter',
    url: 'https://openstax.org/books/anatomy-and-physiology/heart',
    doi: '10.0000/openstax.heart',
    license: 'cc-by',
    journal: 'OpenStax',
    year: 2021,
    date: '2021-06-01',
    fullText: 'The heart is a four chambered pump in the thoracic cavity.',
    language: 'en',
    trustTier: 'akademik',
  },
];

export function mockFirstIngestRecords(limit: number): HarvestRecord[] {
  return Array.from({ length: limit }, (_, index) => ({
    title: `Hemşirelik anatomi kaydı ${index + 1}`,
    url: `https://example.edu/medsight/nursing-anatomy-${index + 1}`,
    doi: `10.0000/medsight.nursing.${index + 1}`,
    license: 'cc-by',
    journal: 'MEDSIGHT izinli katalog',
    year: 2020,
    date: '2020-01-01',
    fullText: `Kalp anatomisi eğitim notu ${index + 1}: kalp dört odacıktan oluşur.`,
    language: 'tr' as const,
    trustTier: 'akademik' as const,
  }));
}

export function harvestNamedSources(names: string[], limit: number): HarvestRecord[] {
  const out: HarvestRecord[] = [];
  if (names.includes('pmc') || names.includes('europepmc')) {
    out.push(...PMC_OA);
  }
  if (names.some((name) => ['who', 'cdc', 'nih', 'saglik', 'openstax'].includes(name))) {
    out.push(
      ...GUIDELINES.filter((item) =>
        names.some((name) => item.url.includes(name === 'saglik' ? 'saglik.gov.tr' : name === 'openstax' ? 'openstax.org' : `${name}.`)),
      ),
    );
  }
  if (out.length === 0 && names.length > 0) {
    out.push(...mockFirstIngestRecords(Math.min(limit, 200)));
  }
  return out.slice(0, limit);
}

export function mockFetchUrl(url: string): HarvestRecord {
  const known = [...PMC_OA, ...GUIDELINES, ...mockFirstIngestRecords(200)].find((item) => item.url === url);
  if (known) return known;
  if (url.includes('/paywall') || url.includes('sciencedirect.com')) {
    return {
      title: url,
      url,
      license: 'cc-by',
      journal: 'Paywall',
      year: 2020,
      date: '2020-01-01',
      fullText: 'Bu tam metin ücretli kaynaktan alınmamalı.',
      language: 'en',
      trustTier: 'akademik',
      paywalled: true,
    };
  }
  if (url.includes('/unknown-license')) {
    return {
      title: 'Lisansı belirsiz kaynak',
      url,
      license: '',
      journal: 'Unknown',
      year: 2020,
      date: '2020-01-01',
      fullText: 'Bu tam metin lisans belirsiz olduğu için saklanmamalı.',
      language: 'tr',
      trustTier: 'akademik',
    };
  }
  if (url.includes('/nc-license')) {
    return {
      title: 'NC kaynak',
      url,
      license: 'cc-by-nc',
      journal: 'NC journal',
      year: 2020,
      date: '2020-01-01',
      fullText: 'NC tam metin genel havuza girmemeli.',
      language: 'tr',
      trustTier: 'akademik',
    };
  }
  if (url.includes('/fail-source')) {
    return {
      title: 'Hatalı kaynak',
      url,
      license: 'cc-by',
      journal: 'Fail',
      year: 2020,
      date: '2020-01-01',
      language: 'tr',
      trustTier: 'akademik',
      fail: true,
    };
  }
  const text = `Kaynak: ${url}`;
  return {
    title: url,
    url,
    license: 'cc-by',
    journal: 'Aday kayıt',
    year: 2020,
    date: '2020-01-01',
    fullText: text,
    language: detectLanguage(text),
    trustTier: 'akademik',
  };
}
