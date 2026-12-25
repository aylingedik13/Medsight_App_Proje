import { t, type MessageKey } from '@medsight/shared';

import { useAppStore } from '@/state/app-store';

export function useCopy() {
  const locale = useAppStore((state) => state.locale);
  return {
    locale,
    t: (key: MessageKey) => t(locale, key),
  };
}
