import { t, type MessageKey } from '@medsight/shared';
import { useCallback } from 'react';

import { useAppStore } from '@/state/app-store';

export function useCopy() {
  const locale = useAppStore((state) => state.locale);
  const translate = useCallback((key: MessageKey) => t(locale, key), [locale]);
  return {
    locale,
    t: translate,
  };
}
