import { apiFetch, probeApiHealth, resolveApiBase } from './session';

describe('api adresi', () => {
  it('webde localhost kalır', () => {
    expect(resolveApiBase('web', 'http://10.87.26.79:3001')).toBe('http://localhost:3001');
  });

  it('telefonda yerel ağ adresini okur', () => {
    expect(resolveApiBase('ios', 'http://10.87.26.79:3001')).toBe('http://10.87.26.79:3001');
    expect(resolveApiBase('android', 'http://10.87.26.79:3001/')).toBe('http://10.87.26.79:3001');
  });

  it('adres yoksa localhost kullanır', () => {
    expect(resolveApiBase('ios', undefined)).toBe('http://localhost:3001');
    expect(resolveApiBase('android', '  ')).toBe('http://localhost:3001');
  });
});

describe('sağlık denemesi', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('başarılı yanıtı döner', async () => {
    globalThis.fetch = jest.fn(async () => ({ ok: true, status: 200 })) as unknown as typeof fetch;
    await expect(probeApiHealth()).resolves.toEqual({ ok: true, status: 200 });
  });

  it('ağ hatasını ayırır', async () => {
    globalThis.fetch = jest.fn(async () => {
      throw new TypeError('Network request failed');
    }) as unknown as typeof fetch;
    await expect(probeApiHealth()).resolves.toEqual({ ok: false, kind: 'network' });
  });

  it('zaman aşımını ayırır', async () => {
    globalThis.fetch = jest.fn(async () => {
      const error = new Error('aborted');
      error.name = 'AbortError';
      throw error;
    }) as unknown as typeof fetch;
    await expect(probeApiHealth()).resolves.toEqual({ ok: false, kind: 'timeout' });
  });

  it('HTTP durumunu ayırır', async () => {
    globalThis.fetch = jest.fn(async () => ({ ok: false, status: 503 })) as unknown as typeof fetch;
    await expect(probeApiHealth()).resolves.toEqual({ ok: false, kind: 'http', status: 503 });
  });
});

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
