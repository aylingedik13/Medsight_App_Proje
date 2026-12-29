import { deleteAsync, readAsStringAsync } from 'expo-file-system/legacy';
import { GLView } from 'expo-gl';
import { Platform } from 'react-native';

type CaptureGl = {
  domElement?: { toDataURL?: (type?: string, quality?: number) => string };
  getContext?: () => unknown;
};

type SnapshotResult = {
  uri?: string | Blob | null;
  localUri?: string;
  base64?: string;
};

export class StageCaptureError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StageCaptureError';
  }
}

function jpegDataUrl(base64: string): string {
  const trimmed = base64.trim();
  if (trimmed.startsWith('data:image/')) return trimmed;
  return `data:image/jpeg;base64,${trimmed}`;
}

export async function readSnapshotUri(uri: string): Promise<string> {
  try {
    const encoded = await readAsStringAsync(uri, { encoding: 'base64' });
    if (!encoded) {
      throw new StageCaptureError('Görüntü dosyası boş');
    }
    return jpegDataUrl(encoded);
  } finally {
    await deleteAsync(uri, { idempotent: true }).catch(() => undefined);
  }
}

function snapshotBase64(snapshot: SnapshotResult): string | null {
  if (typeof snapshot.base64 === 'string' && snapshot.base64.length > 0) {
    return jpegDataUrl(snapshot.base64);
  }
  if (typeof snapshot.uri === 'string' && snapshot.uri.startsWith('data:image/')) {
    return snapshot.uri;
  }
  return null;
}

function snapshotFileUri(snapshot: SnapshotResult): string | null {
  if (typeof snapshot.uri === 'string' && snapshot.uri.length > 0 && !snapshot.uri.startsWith('data:')) {
    return snapshot.uri;
  }
  if (typeof snapshot.localUri === 'string' && snapshot.localUri.length > 0 && !snapshot.localUri.startsWith('data:')) {
    return snapshot.localUri;
  }
  return null;
}

export async function captureStageImage(gl: CaptureGl): Promise<string> {
  if (Platform.OS === 'web') {
    const canvas = gl.domElement;
    if (typeof canvas?.toDataURL === 'function') {
      return canvas.toDataURL('image/jpeg', 0.72);
    }
    throw new StageCaptureError('Tuval hazır değil');
  }
  const context = gl.getContext?.();
  if (!context) {
    throw new StageCaptureError('Tuval hazır değil');
  }
  const snapshot = (await GLView.takeSnapshotAsync(context as Parameters<typeof GLView.takeSnapshotAsync>[0], {
    format: 'jpeg',
    compress: 0.72,
  })) as SnapshotResult;
  const inline = snapshotBase64(snapshot);
  if (inline) return inline;
  const uri = snapshotFileUri(snapshot);
  if (!uri) {
    throw new StageCaptureError('Görüntü adresi yok');
  }
  return readSnapshotUri(uri);
}
