import { detectPreferredLocale, type Locale } from '@medsight/shared';
import { NativeModules, Platform } from 'react-native';

function readDeviceLanguageTag(): string | undefined {
  if (Platform.OS === 'ios') {
    const settings = NativeModules.SettingsManager?.settings as
      | { AppleLocale?: string; AppleLanguages?: string[] }
      | undefined;
    return settings?.AppleLocale ?? settings?.AppleLanguages?.[0];
  }
  if (Platform.OS === 'android') {
    const identifier = NativeModules.I18nManager?.localeIdentifier as string | undefined;
    return identifier;
  }
  if (typeof navigator !== 'undefined' && navigator.language) {
    return navigator.language;
  }
  return Intl.DateTimeFormat().resolvedOptions().locale;
}

export function detectDeviceLocale(): Locale {
  return detectPreferredLocale(readDeviceLanguageTag());
}
