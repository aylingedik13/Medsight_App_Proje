import { apiFetch } from './session';

describe('oturum yenileme', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('eşzamanlı 401 isteklerinde yenilemeyi bir kez yapar', async () => {
    let refreshCalls = 0;
    let meCalls = 0;
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/auth/refresh')) {
        refreshCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 30));
        return {
          ok: true,
          status: 200,
          json: async () => ({
            tokens: { accessToken: 'next-access-token-16', refreshToken: 'next-refresh-token-16' },
          }),
        } as Response;
      }
      meCalls += 1;
      if (meCalls <= 2) {
        return { ok: false, status: 401, json: async () => ({ error: 'Giriş bilgileri doğrulanamadı' }) } as Response;
      }
      return { ok: true, status: 200, json: async () => ({ id: 'user-1' }) } as Response;
    }) as unknown as typeof fetch;

    const [first, second] = await Promise.all([apiFetch('/me'), apiFetch('/notes')]);
    expect(refreshCalls).toBe(1);
    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
  });
});
