import { describe, expect, it } from 'vitest';
import { flagHourlySources, runPoolQualityJob } from '../src/sigi-hourly.ts';

describe('Sigi saatlik kaynak kontrolü', () => {
  it('kırık bağlantı ve geri çekilmiş kaydı işaretler', () => {
    const flagged = flagHourlySources([
      { id: 'ok', url: 'https://example.edu/ok', year: 2020, retracted: false, linkOk: true },
      { id: 'gone', url: 'https://example.edu/gone', year: 2020, retracted: true, linkOk: true },
      { id: 'http', url: 'http://example.edu/insecure', year: 2020, retracted: false, linkOk: true },
    ]);
    expect(flagged).toEqual(['gone', 'http']);
  });

  it('çelişki ve çift kaydı kalite işinde yakalar', () => {
    const result = runPoolQualityJob([
      {
        id: 'left',
        title: 'Kalp',
        excerpt: 'Kalp dört odacıktan oluşur.',
        topic: 'kalp',
        doi: '10.0000/a',
        pmid: '30000002',
        url: 'https://example.edu/a',
        license: 'cc-by',
        year: 2019,
        status: 'onayli',
        scope: 'genel',
        retracted: false,
        linkOk: true,
      },
      {
        id: 'right',
        title: 'Kalp kopya',
        excerpt: 'Kalp üç odacıktan oluşur.',
        topic: 'kalp',
        doi: '10.0000/a',
        pmid: '30000099',
        url: 'https://example.edu/b',
        license: 'cc-by',
        year: 2019,
        status: 'onayli',
        scope: 'genel',
        retracted: false,
        linkOk: true,
      },
      {
        id: 'other',
        title: 'Kalp alternatif',
        excerpt: 'Kalp üç odacıktan oluşur.',
        topic: 'kalp',
        doi: '10.0000/c',
        pmid: '30000100',
        url: 'https://example.edu/c',
        license: 'cc-by',
        year: 2019,
        status: 'onayli',
        scope: 'genel',
        retracted: false,
        linkOk: true,
      },
    ]);
    expect(result.duplicates).toEqual(['left:right']);
    expect(result.contradictions).toEqual(['left:other']);
  });
});
