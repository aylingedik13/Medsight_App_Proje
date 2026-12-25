import { describe, expect, it } from 'vitest';
import { flagHourlySources } from '../src/sigi-hourly.ts';

describe('Sigi saatlik kaynak kontrolü', () => {
  it('kırık bağlantı ve geri çekilmiş kaydı işaretler', () => {
    const flagged = flagHourlySources([
      { id: 'ok', url: 'https://example.edu/ok', year: 2020, retracted: false, linkOk: true },
      { id: 'gone', url: 'https://example.edu/gone', year: 2020, retracted: true, linkOk: true },
      { id: 'http', url: 'http://example.edu/insecure', year: 2020, retracted: false, linkOk: true },
    ]);
    expect(flagged).toEqual(['gone', 'http']);
  });
});
