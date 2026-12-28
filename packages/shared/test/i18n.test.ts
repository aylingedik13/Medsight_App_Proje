import { describe, expect, it } from 'vitest';
import {
  detectPreferredLocale,
  formatLocaleCurrency,
  formatLocaleDate,
  formatLocaleNumber,
  isRtlLocale,
  languageCatalog,
  resolveLocale,
  t,
} from '../src/i18n.ts';
import { resolveLegalTexts } from '../src/legal.ts';

describe('i18n', () => {
  it('dil değişince metin değişir', () => {
    expect(t('tr', 'follow')).toBe('Takip et');
    expect(t('en', 'follow')).toBe('Follow');
  });

  it('bilinmeyen dil İngilizceye düşer', () => {
    expect(resolveLocale('de-DE')).toBe('en');
    expect(t('de', 'follow')).toBe('Follow');
  });

  it('telefon dili destekleniyorsa onu seçer, değilse İngilizceye düşer', () => {
    expect(detectPreferredLocale('tr-TR')).toBe('tr');
    expect(detectPreferredLocale('en-US')).toBe('en');
    expect(detectPreferredLocale('es-ES')).toBe('en');
    expect(detectPreferredLocale(undefined)).toBe('en');
  });

  it('eksik çeviri İngilizceye, o da yoksa Türkçeye düşer', () => {
    expect(t('en', 'follow')).toBe('Follow');
    expect(t('tr', 'appName')).toBe('MEDSIGHT');
    expect(t('en', 'appName')).not.toBe('follow');
  });

  it('planlanan diller katalogda Yakında durumundadır', () => {
    expect(languageCatalog.filter((item) => item.status === 'full').map((item) => item.id)).toEqual(['tr', 'en']);
    expect(languageCatalog.some((item) => item.id === 'ar' && item.status === 'planned' && item.rtl)).toBe(true);
    expect(isRtlLocale('ar')).toBe(true);
    expect(isRtlLocale('tr')).toBe(false);
  });

  it('tarih, sayı ve para seçilen dile göre biçimlenir', () => {
    expect(formatLocaleNumber(1200, 'tr')).toMatch(/1.?200/);
    expect(formatLocaleNumber(1200, 'en')).toMatch(/1,200/);
    expect(formatLocaleCurrency(12.5, 'tr')).toMatch(/12/);
    expect(formatLocaleDate('2026-12-27', 'en')).toMatch(/2026/);
  });

  it('burs verenler uyarısı TR ve EN gelir', () => {
    expect(t('tr', 'scholarshipInfoWarning')).toBe('Bilgi amaçlıdır, resmî siteden doğrula');
    expect(t('en', 'scholarshipInfoWarning')).toBe('For information only; verify on the official site');
    expect(t('tr', 'scholarshipSample')).toBe('Örnek');
    expect(t('en', 'scholarshipProviders')).toBe('Scholarship providers');
  });

  it('genel boş durum metni kullanıcıya uygun gelir', () => {
    expect(t('tr', 'emptyBody')).toBe('Bu bölümde henüz gösterilecek içerik yok.');
    expect(t('en', 'emptyBody')).toBe('There is nothing to show in this section yet.');
    expect(t('tr', 'emptyBody')).not.toMatch(/sonraki faz|Kabuk/);
    expect(t('en', 'emptyBody')).not.toMatch(/later phase|shell/i);
  });

  it('hukuki metin onaylı çeviri yoksa orijinal dili ve notu verir', () => {
    const fallback = resolveLegalTexts('es');
    expect(fallback.usedOriginal).toBe(true);
    expect(fallback.texts.privacy).toMatch(/Aydınlatma/);
    const english = resolveLegalTexts('en');
    expect(english.usedOriginal).toBe(false);
    expect(english.texts.privacy).toMatch(/privacy/i);
    expect(resolveLegalTexts('tr').texts.privacy).toMatch(/uçtan uca şifreleme yoktur/);
    expect(english.texts.privacy).toMatch(/no end-to-end encryption/i);
  });
});
