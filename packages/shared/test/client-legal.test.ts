import { describe, expect, it } from 'vitest';
import { isClientVersionSupported } from '../src/client-version.ts';
import { LEGAL_LAWYER_APPROVED, legalConsentSchema, legalTexts } from '../src/legal.ts';
import { t } from '../src/i18n.ts';

describe('istemci sürümü', () => {
  it('eski sürümü reddeder, güncel sürümü kabul eder', () => {
    expect(isClientVersionSupported('0.9.0')).toBe(false);
    expect(isClientVersionSupported('1.0.0')).toBe(true);
    expect(isClientVersionSupported('bozuk')).toBe(false);
  });
});

describe('yasal metinler', () => {
  it('hukukçu onayı olmadan yayın metni sayılmaz', () => {
    expect(LEGAL_LAWYER_APPROVED).toBe(false);
    expect(legalTexts.tr.privacy.length).toBeGreaterThan(20);
    expect(legalTexts.en.terms.length).toBeGreaterThan(20);
    expect(t('tr', 'legalPendingLawyer')).toMatch(/hukukçu/);
  });

  it('üç onay olmadan rıza kaydı reddedilir', () => {
    expect(() =>
      legalConsentSchema.parse({
        schema_version: 1,
        privacyAccepted: true,
        consentAccepted: true,
        termsAccepted: false,
      }),
    ).toThrow();
  });
});
