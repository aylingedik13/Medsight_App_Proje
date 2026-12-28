import { isRtlLocale, resolveLocale } from '@medsight/shared';
import { I18nManager, Platform } from 'react-native';

export function applyLayoutDirection(locale: string): void {
  I18nManager.allowRTL(true);
  const rtl = isRtlLocale(locale);
  if (I18nManager.isRTL !== rtl) {
    I18nManager.forceRTL(rtl);
  }
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    document.documentElement.lang = resolveLocale(locale);
  }
}
