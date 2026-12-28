import { useEffect, useState } from 'react';

import { apiFetch } from '@/auth/session';

export function useDmAccess() {
  const [allowed, setAllowed] = useState<boolean | null>(null);

  useEffect(() => {
    let cancelled = false;
    void apiFetch('/dm/access')
      .then(async (response) => {
        if (!response.ok) {
          if (!cancelled) setAllowed(null);
          return;
        }
        const body: unknown = await response.json();
        const next = Boolean(body && typeof body === 'object' && 'allowed' in body && body.allowed === true);
        if (!cancelled) setAllowed(next);
      })
      .catch(() => {
        if (!cancelled) setAllowed(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return allowed;
}
