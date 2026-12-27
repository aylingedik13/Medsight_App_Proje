export const CLIENT_VERSION = '1.0.0';
export const MIN_CLIENT_VERSION = '1.0.0';
export const CLIENT_VERSION_HEADER = 'x-medsight-client';
export const CLIENT_OUTDATED_MESSAGE = 'Bu uygulama sürümü artık desteklenmiyor. Lütfen güncelleyin.';

function parts(version: string): number[] | null {
  const trimmed = version.trim();
  if (!/^\d+\.\d+\.\d+$/.test(trimmed)) {
    return null;
  }
  return trimmed.split('.').map((item) => Number(item));
}

export function compareClientVersions(left: string, right: string): number | null {
  const a = parts(left);
  const b = parts(right);
  if (!a || !b) {
    return null;
  }
  for (let i = 0; i < 3; i += 1) {
    const delta = (a[i] ?? 0) - (b[i] ?? 0);
    if (delta !== 0) {
      return delta;
    }
  }
  return 0;
}

export function isClientVersionSupported(version: string, minimum = MIN_CLIENT_VERSION): boolean {
  const compared = compareClientVersions(version, minimum);
  return compared !== null && compared >= 0;
}
