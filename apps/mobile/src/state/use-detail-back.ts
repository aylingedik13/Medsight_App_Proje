import { useEffect, useRef } from 'react';

import { useAppStore } from '@/state/app-store';

export function useDetailBack(active: boolean, close: () => void): void {
  const setDetailBack = useAppStore((state) => state.setDetailBack);
  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  }, [close]);
  useEffect(() => {
    if (!active) {
      setDetailBack(null);
      return;
    }
    setDetailBack(() => {
      closeRef.current();
      return true;
    });
    return () => setDetailBack(null);
  }, [active, setDetailBack]);
}
