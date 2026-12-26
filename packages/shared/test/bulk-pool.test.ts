import { describe, expect, it } from 'vitest';
import {
  checkTermErrors,
  classifyBulkLicense,
  evalSet,
  matchAllowlist,
  multilingualMatch,
  topicCoverage,
  topicTree,
} from '../src/bulk-pool.ts';

describe('Faz 09 konu ağacı ve izin listesi', () => {
  it('konu ağacı temel dalları ve alt konuları taşır', () => {
    const ids = topicTree.topics.map((topic) => topic.id);
    expect(ids).toEqual([
      'anatomi',
      'fizyoloji',
      'histoloji',
      'biyokimya',
      'farmakoloji',
      'patoloji',
      'mikrobiyoloji',
      'dahiliye',
    ]);
    expect(topicTree.topics[0]?.children?.some((child) => child.id === 'anatomi-kalp')).toBe(true);
  });

  it('kapsam göstergesi kaynak sayısına göre değişir', () => {
    const empty = topicCoverage([]);
    expect(empty[0]?.coverage).toBe('bos');
    const filled = topicCoverage([
      { title: 'Kalp', excerpt: 'Kalp dört odacıktan oluşur', topic: 'kalp', status: 'onayli', metadataOnly: false },
    ]);
    expect(filled[0]?.sourceCount).toBeGreaterThan(0);
    expect(filled[0]?.coverage).toBe('kismi');
  });

  it('sınama seti yaklaşık 50 sorudur ve havuzda olan ile olmayanı ayırır', () => {
    expect(evalSet.questions.length).toBe(50);
    expect(evalSet.questions.some((item) => item.expectSourced)).toBe(true);
    expect(evalSet.questions.some((item) => !item.expectSourced)).toBe(true);
  });

  it('izin listesi güven katmanını döner, yabancı hostu reddeder', () => {
    expect(matchAllowlist('https://www.who.int/publications/x')?.tier).toBe('resmi_kurum');
    expect(matchAllowlist('https://pmc.ncbi.nlm.nih.gov/articles/PMC1/')?.tier).toBe('akademik');
    expect(matchAllowlist('https://evil.example.net/paper')).toBeNull();
  });

  it('Türkçe soru İngilizce kalp kaynağını bulur', () => {
    expect(
      multilingualMatch(
        'Kalbin odacıkları nelerdir?',
        'The heart has four chambers: right atrium, right ventricle, left atrium and left ventricle.',
      ),
    ).toBe(true);
  });

  it('İngilizce kaynaktan Türkçe yanıtta terim hatasını yakalar', () => {
    expect(checkTermErrors('Kalbin avlu kısmı kanı alır.', 'The atrium receives blood.', 'tr')).toContain(
      'Terim hatası: atrium → avlu',
    );
    expect(checkTermErrors('Kalbin atriyum odacığı kanı alır.', 'The atrium receives blood.', 'tr')).toEqual([]);
  });

  it('lisansı belirsiz kaydı bekletir, NC lisansı reddeder, paywall üst veri bırakır', () => {
    expect(classifyBulkLicense({ license: '', sourceUrl: 'https://example.edu/a' }).decision).toBe('hold');
    expect(classifyBulkLicense({ license: 'cc-by-nc', sourceUrl: 'https://example.edu/a' }).decision).toBe('reject');
    expect(
      classifyBulkLicense({ license: 'cc-by', sourceUrl: 'https://www.sciencedirect.com/science/article/pii/x' }).decision,
    ).toBe('metadata_only');
  });
});
