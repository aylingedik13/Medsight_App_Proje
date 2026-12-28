import { describe, expect, it } from 'vitest';
import {
  cardLicenseOk,
  dmContainsLink,
  dmMediaUploadSchema,
  dmOpenSchema,
  dmSendCardSchema,
  dmSendSchema,
  scanDmInappropriate,
  scanDmMalware,
  scanDmText,
} from '../src/dm.ts';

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

  it('yasaklı tür ve zararlı imzayı reddeder', () => {
    const exe = scanDmMalware({ filename: 'not.exe', mime: 'application/pdf', bytes: Uint8Array.from([0x4d, 0x5a, 0x90]) });
    expect(exe.blocked).toBe(true);
    const pdf = scanDmMalware({
      filename: 'ders.pdf',
      mime: 'application/pdf',
      bytes: Uint8Array.from([0x25, 0x50, 0x44, 0x46, 0x2d]),
    });
    expect(pdf.blocked).toBe(false);
    expect(() =>
      dmMediaUploadSchema.parse({
        schema_version: 1,
        threadId: 't1',
        filename: 'arsiv.zip',
        mime: 'application/zip',
        contentBase64: 'AAAAAAAA',
      }),
    ).toThrow();
  });

  it('uygunsuz görsel ve belirsiz taramayı fail-closed keser', () => {
    expect(scanDmInappropriate({ filename: 'ders.jpg', ocrText: 'kalp notu', faces: 0 }).blocked).toBe(false);
    expect(scanDmInappropriate({ filename: 'ciplak.jpg', ocrText: '', faces: 0 }).blocked).toBe(true);
    expect(scanDmInappropriate({ filename: 'ders.jpg', ocrFailed: true, faces: 0 }).blocked).toBe(true);
    expect(scanDmInappropriate({ filename: 'ders.jpg', ocrText: '', faces: 'uncertain' }).review).toBe(true);
  });

  it('kaynak kartında lisans ve https ister', () => {
    expect(
      cardLicenseOk({
        kind: 'source',
        title: 'Kalp',
        license: 'CC-BY',
        sourceUrl: 'https://example.edu/kalp',
      }),
    ).toBe(true);
    expect(cardLicenseOk({ kind: 'source', title: 'Kalp' })).toBe(false);
    expect(dmSendCardSchema.parse({ schema_version: 1, card: { kind: 'note', title: 'Ders notu' } }).card.kind).toBe(
      'note',
    );
  });
});
