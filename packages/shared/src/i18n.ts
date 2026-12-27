import { enMessages } from './i18n/en.ts';
import { trMessages } from './i18n/tr.ts';

export const supportedLocales = ['tr', 'en'] as const;
export type Locale = (typeof supportedLocales)[number];
export type MessageKey = keyof typeof trMessages;

export const plannedLocales = ['es', 'ar', 'fr', 'pt', 'hi', 'zh', 'ru', 'de', 'id'] as const;
export type PlannedLocale = (typeof plannedLocales)[number];

export type LanguageStatus = 'full' | 'experimental' | 'planned';

export const languageCatalog: ReadonlyArray<{
  id: string;
  status: LanguageStatus;
  nativeName?: string;
  nativeNameKey?: MessageKey;
  rtl: boolean;
}> = [
  { id: 'tr', status: 'full', nativeNameKey: 'languageNameTr', rtl: false },
  { id: 'en', status: 'full', nativeNameKey: 'languageNameEn', rtl: false },
  { id: 'es', status: 'planned', nativeName: 'Español', rtl: false },
  { id: 'ar', status: 'planned', nativeName: 'العربية', rtl: true },
  { id: 'fr', status: 'planned', nativeName: 'Français', rtl: false },
  { id: 'pt', status: 'planned', nativeName: 'Português', rtl: false },
  { id: 'hi', status: 'planned', nativeName: 'हिन्दी', rtl: false },
  { id: 'zh', status: 'planned', nativeName: '中文', rtl: false },
  { id: 'ru', status: 'planned', nativeName: 'Русский', rtl: false },
  { id: 'de', status: 'planned', nativeName: 'Deutsch', rtl: false },
  { id: 'id', status: 'planned', nativeName: 'Bahasa Indonesia', rtl: false },
];

const dictionaries: Record<Locale, Record<MessageKey, string>> = {
  tr: trMessages,
  en: enMessages,
};

export function isSupportedLocale(value: string): value is Locale {
  return value === 'tr' || value === 'en';
}

export function languageFromTag(tag: string): string {
  return tag.trim().toLowerCase().replace('_', '-').split('-')[0] ?? '';
}

export function resolveLocale(locale: string): Locale {
  const language = languageFromTag(locale);
  return isSupportedLocale(language) ? language : 'en';
}

export function detectPreferredLocale(tag: string | undefined): Locale {
  if (!tag) return 'en';
  return resolveLocale(tag);
}

export function isRtlLocale(locale: string): boolean {
  const language = languageFromTag(locale);
  return languageCatalog.some((item) => item.id === language && item.rtl);
}

export function t(locale: string, key: MessageKey): string {
  const resolved = resolveLocale(locale);
  const primary = dictionaries[resolved][key];
  if (primary) return primary;
  const english = dictionaries.en[key];
  if (english) return english;
  const turkish = dictionaries.tr[key];
  if (turkish) return turkish;
  return dictionaries.en.appName;
}

export function localeTag(locale: string): string {
  return resolveLocale(locale) === 'en' ? 'en-GB' : 'tr-TR';
}

export function formatLocaleDate(value: Date | string | number, locale: string): string {
  const date = value instanceof Date ? value : new Date(value);
  return new Intl.DateTimeFormat(localeTag(locale), { dateStyle: 'medium' }).format(date);
}

export function formatLocaleNumber(value: number, locale: string): string {
  return new Intl.NumberFormat(localeTag(locale)).format(value);
}

export function formatLocaleCurrency(value: number, locale: string, currency = 'TRY'): string {
  return new Intl.NumberFormat(localeTag(locale), { style: 'currency', currency }).format(value);
}
