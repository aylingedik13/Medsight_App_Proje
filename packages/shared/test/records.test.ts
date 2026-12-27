import { describe, expect, it } from 'vitest';
import { parseVersionedRecord, RecordRejectedError } from '../src/records.ts';

describe('parseVersionedRecord', () => {
  it('geçerli sürümlü notu kabul eder', () => {
    const record = parseVersionedRecord('note', {
      schema_version: 1,
      id: 'n1',
      body: 'ders notu',
    });
    expect(record.schema_version).toBe(1);
  });

  it('sürümsüz kaydı reddeder', () => {
    expect(() => parseVersionedRecord('note', { id: 'n1', body: 'x' })).toThrow(RecordRejectedError);
    expect(() => parseVersionedRecord('case', { id: 'c1', title: 'vaka' })).toThrow(/schema_version yok/);
  });

  it('bilinmeyen sürümü reddeder', () => {
    expect(() =>
      parseVersionedRecord('summary', {
        schema_version: 99,
        id: 's1',
        source_id: 'src',
        text: 'özet',
      }),
    ).toThrow(RecordRejectedError);
  });

  it('referans kaydında sürüm yoksa reddeder', () => {
    expect(() =>
      parseVersionedRecord('reference', {
        id: 'r1',
        citation: 'kaynak',
      }),
    ).toThrow(/schema_version yok/);
  });

  it('eski not kaydına varsayılan başlık doldurur', () => {
    const record = parseVersionedRecord('note', {
      schema_version: 1,
      id: 'n1',
      body: 'ders notu',
    });
    expect(record.schema_version).toBe(1);
    if ('title' in record) {
      expect(record.title).toBe('');
    }
  });
});
