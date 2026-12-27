import { isRtlLocale } from '@medsight/shared';
import { I18nManager } from 'react-native';

export function applyLayoutDirection(locale: string): void {
  I18nManager.allowRTL(true);
  const rtl = isRtlLocale(locale);
  if (I18nManager.isRTL !== rtl) {
    I18nManager.forceRTL(rtl);
  }
}
