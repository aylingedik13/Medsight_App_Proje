import AsyncStorage from '@react-native-async-storage/async-storage';
import { isSupportedLocale, type Locale } from '@medsight/shared';

const KEY = 'medsight.preferences.v1';

export type ThemePreference = 'light' | 'dark' | 'system';
export type FontScalePreference = 1 | 1.25 | 1.5 | 2;

export type StoredPreferences = {
  locale: Locale;
  themePreference: ThemePreference;
  fontScale: FontScalePreference;
  sigiReplyLocale: Locale;
  quietHours: boolean;
};

const defaults: StoredPreferences = {
  locale: 'tr',
  themePreference: 'system',
  fontScale: 1,
  sigiReplyLocale: 'tr',
  quietHours: false,
};

function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && isSupportedLocale(value);
}

function isThemePreference(value: unknown): value is ThemePreference {
  return value === 'light' || value === 'dark' || value === 'system';
}

function isFontScale(value: unknown): value is FontScalePreference {
  return value === 1 || value === 1.25 || value === 1.5 || value === 2;
}

export async function readPreferences(): Promise<StoredPreferences | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const record = parsed as Record<string, unknown>;
    return {
      locale: isLocale(record.locale) ? record.locale : 'en',
      themePreference: isThemePreference(record.themePreference) ? record.themePreference : defaults.themePreference,
      fontScale: isFontScale(record.fontScale) ? record.fontScale : defaults.fontScale,
      sigiReplyLocale: isLocale(record.sigiReplyLocale) ? record.sigiReplyLocale : 'en',
      quietHours: record.quietHours === true,
    };
  } catch {
    return null;
  }
}

export async function writePreferences(value: StoredPreferences): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(value));
}
