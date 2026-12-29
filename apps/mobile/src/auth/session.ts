import { CLIENT_VERSION, CLIENT_VERSION_HEADER, publicProfileSchema, type PublicProfileDto } from '@medsight/shared';

import { recordDevError } from '@/state/dev-error';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const ACCESS_KEY = 'medsight_access';
const REFRESH_KEY = 'medsight_refresh';
const DEVICE_KEY = 'medsight_device';

type TokenPair = { accessToken: string; refreshToken: string };

let memoryTokens: TokenPair | null = null;
let memoryDevice: string | null = null;
let refreshInFlight: Promise<boolean> | null = null;

function nativeStore() {
  if (Platform.OS === 'web') {
    return null;
  }
  return SecureStore;
}

export async function getDeviceId(): Promise<string> {
  const store = await nativeStore();
  if (store) {
    const existing = await store.getItemAsync(DEVICE_KEY);
    if (existing) return existing;
    const created = `device-${Date.now()}`;
    await store.setItemAsync(DEVICE_KEY, created);
    return created;
  }
  if (!memoryDevice) {
    memoryDevice = `web-${Date.now()}`;
  }
  return memoryDevice;
}

export async function saveTokens(tokens: TokenPair): Promise<void> {
  if (Platform.OS === 'web') {
    memoryTokens = null;
    return;
  }
  memoryTokens = tokens;
  const store = await nativeStore();
  if (!store) return;
  await store.setItemAsync(ACCESS_KEY, tokens.accessToken);
  await store.setItemAsync(REFRESH_KEY, tokens.refreshToken);
}

export async function readAccessToken(): Promise<string | null> {
  if (Platform.OS === 'web') {
    return null;
  }
  const store = await nativeStore();
  if (store) {
    return store.getItemAsync(ACCESS_KEY);
  }
  return memoryTokens?.accessToken ?? null;
}

export async function readRefreshToken(): Promise<string | null> {
  if (Platform.OS === 'web') {
    return null;
  }
  const store = await nativeStore();
  if (store) {
    return store.getItemAsync(REFRESH_KEY);
  }
  return memoryTokens?.refreshToken ?? null;
}

export async function clearTokens(): Promise<void> {
  memoryTokens = null;
  const store = await nativeStore();
  if (!store) return;
  await store.deleteItemAsync(ACCESS_KEY);
  await store.deleteItemAsync(REFRESH_KEY);
}

const LOCAL_API_BASE = 'http://localhost:3001';

export function resolveApiBase(
  os: typeof Platform.OS = Platform.OS,
  publicUrl: string | undefined = process.env.EXPO_PUBLIC_API_URL,
): string {
  if (os === 'web') {
    return LOCAL_API_BASE;
  }
  const trimmed = publicUrl?.trim().replace(/\/$/, '') ?? '';
  return trimmed.length > 0 ? trimmed : LOCAL_API_BASE;
}

export const apiBase = resolveApiBase();

export type HealthProbeResult =
  | { ok: true; status: number }
  | { ok: false; kind: 'timeout' | 'network' | 'http'; status?: number };

export async function probeApiHealth(timeoutMs = 8000): Promise<HealthProbeResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${apiBase}/health`, { signal: controller.signal });
    if (!response.ok) {
      return { ok: false, kind: 'http', status: response.status };
    }
    return { ok: true, status: response.status };
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      return { ok: false, kind: 'timeout' };
    }
    return { ok: false, kind: 'network' };
  } finally {
    clearTimeout(timer);
  }
}

export async function apiFetch(
  path: string,
  init: RequestInit = {},
  timeoutMs = 8000,
  options: { refreshOn401?: boolean } = {},
): Promise<Response> {
  const token = await readAccessToken();
  const headers = new Headers(init.headers);
  if (!headers.has('content-type') && init.body) {
    headers.set('content-type', 'application/json');
  }
  if (token) {
    headers.set('authorization', `Bearer ${token}`);
  }
  headers.set(CLIENT_VERSION_HEADER, CLIENT_VERSION);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let response: Response;
  try {
    response = await fetch(`${apiBase}${path}`, {
      ...init,
      credentials: 'include',
      headers,
      signal: init.signal ?? controller.signal,
    });
  } catch (error) {
    clearTimeout(timer);
    throw error;
  }
  clearTimeout(timer);
  if (response.status !== 401 || path === '/auth/refresh' || options.refreshOn401 === false) {
    return response;
  }
  const refreshed = await refreshSession();
  if (!refreshed) {
    return response;
  }
  const retryHeaders = new Headers(init.headers);
  if (!retryHeaders.has('content-type') && init.body) {
    retryHeaders.set('content-type', 'application/json');
  }
  const nextToken = await readAccessToken();
  if (nextToken) {
    retryHeaders.set('authorization', `Bearer ${nextToken}`);
  }
  retryHeaders.set(CLIENT_VERSION_HEADER, CLIENT_VERSION);
  return fetch(`${apiBase}${path}`, {
    ...init,
    credentials: 'include',
    headers: retryHeaders,
  });
}

export async function refreshSession(): Promise<boolean> {
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = runRefresh().finally(() => {
    refreshInFlight = null;
  });
  return refreshInFlight;
}

async function runRefresh(): Promise<boolean> {
  const deviceId = await getDeviceId();
  const refreshToken = await readRefreshToken();
  const response = await fetch(`${apiBase}/auth/refresh`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      deviceId,
      ...(refreshToken ? { refreshToken } : {}),
    }),
  });
  if (!response.ok) {
    await clearTokens();
    return false;
  }
  const body: unknown = await response.json();
  if (
    body &&
    typeof body === 'object' &&
    'tokens' in body &&
    body.tokens &&
    typeof body.tokens === 'object' &&
    'accessToken' in body.tokens &&
    'refreshToken' in body.tokens &&
    typeof body.tokens.accessToken === 'string' &&
    typeof body.tokens.refreshToken === 'string'
  ) {
    await saveTokens({
      accessToken: body.tokens.accessToken,
      refreshToken: body.tokens.refreshToken,
    });
    return true;
  }
  return Platform.OS === 'web';
}

export async function restoreSession(): Promise<PublicProfileDto | null> {
  try {
    const response = await apiFetch('/me');
    if (!response.ok) {
      return null;
    }
    const parsed = publicProfileSchema.safeParse(await response.json());
    return parsed.success ? parsed.data : null;
  } catch (error) {
    recordDevError('session', error);
    return null;
  }
}
