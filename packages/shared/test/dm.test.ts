import { describe, expect, it } from 'vitest';
import { dmContainsLink, dmOpenSchema, dmSendSchema, scanDmText } from '../src/dm.ts';

describe('özel mesaj kuralları', () => {
  it('geçerli metin mesajını kabul eder', () => {
    expect(dmSendSchema.parse({ schema_version: 1, text: 'Notunu paylaşabilir misin?' }).text).toContain('Notunu');
    expect(dmOpenSchema.parse({ schema_version: 1, username: 'mert_med', text: 'Merhaba' }).username).toBe('mert_med');
  });

  it('boş veya sürümsüz mesajı reddeder', () => {
    expect(() => dmSendSchema.parse({ schema_version: 1, text: '   ' })).toThrow();
    expect(() => dmSendSchema.parse({ text: 'Merhaba' })).toThrow();
  });

  it('kart, IBAN ve kimlik şüphesini işaretler', () => {
    expect(scanDmText('IBAN TR330006100519786457841326').suspicious).toBe(true);
    expect(scanDmText('TCKN 10000000146').blocked).toBe(true);
    expect(scanDmText('Ders notunu yarın konuşalım').suspicious).toBe(false);
  });

  it('bağlantıyı önizlemeden işaretler', () => {
    expect(dmContainsLink('Kaynak: https://example.edu/kalp')).toBe(true);
    expect(dmContainsLink('Kaynak yok')).toBe(false);
  });
});
