import { describe, expect, it } from 'vitest';
import { isValidTckn, piiScanFailedClosed, scanTextForPii } from '../src/pii.ts';

describe('PII metin kuralları', () => {
  it('geçerli TCKN yakalar', () => {
    expect(isValidTckn('10000000146')).toBe(true);
    expect(scanTextForPii('Kimlik 10000000146').some((item) => item.category === 'tckn')).toBe(true);
  });

  it('telefon ve protokol numarasını yakalar', () => {
    expect(scanTextForPii('Ara: 0532 123 45 67').some((item) => item.category === 'phone')).toBe(true);
    expect(scanTextForPii('Protokol no 445566').some((item) => item.category === 'protocol')).toBe(true);
  });

  it('OCR çökünce fail-closed kalır', () => {
    const result = piiScanFailedClosed({ text: 'temiz not', ocrFailed: true });
    expect(result.blocked).toBe(true);
    expect(result.categories).toContain('ocr_failed');
  });

  it('yüz veya belirsiz görüntüde yayını keser', () => {
    expect(piiScanFailedClosed({ text: 'vaka', faces: 1 }).blocked).toBe(true);
    expect(piiScanFailedClosed({ text: 'vaka', faces: 'uncertain' }).blocked).toBe(true);
  });

  it('temiz eğitim metnini geçirir', () => {
    expect(piiScanFailedClosed({ text: 'Kalp debisi eğitim notu', faces: 0 }).blocked).toBe(false);
  });
});
