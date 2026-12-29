import { MAX_IMAGE_EDGE, MAX_UPLOAD_BYTES } from '@medsight/shared';
import * as Manipulator from 'expo-image-manipulator';

export const IMAGE_COMPRESS = 0.8;

export type PreparedUpload = {
  filename: string;
  mime: 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf';
  contentBase64: string;
  width?: number;
  height?: number;
};

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (const value of bytes) {
    binary += String.fromCharCode(value);
  }
  return btoa(binary);
}

export async function prepareBrowserFile(file: File): Promise<PreparedUpload> {
  if (file.type === 'application/pdf') {
    const buffer = new Uint8Array(await file.arrayBuffer());
    return { filename: file.name, mime: 'application/pdf', contentBase64: bytesToBase64(buffer) };
  }

  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_IMAGE_EDGE / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('Görsel hazırlanamadı');
  }
  context.drawImage(bitmap, 0, 0, width, height);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((next) => (next ? resolve(next) : reject(new Error('Görsel sıkıştırılamadı'))), 'image/jpeg', IMAGE_COMPRESS);
  });
  const bytes = new Uint8Array(await blob.arrayBuffer());
  if (bytes.byteLength === 0 || bytes.byteLength > MAX_UPLOAD_BYTES) {
    throw new Error('Görsel boyutu sınırı aşıldı');
  }
  return {
    filename: file.name.replace(/\.[^.]+$/, '') + '.jpg',
    mime: 'image/jpeg',
    contentBase64: bytesToBase64(bytes),
    width,
    height,
  };
}

export function resizeForMaxEdge(
  width?: number,
  height?: number,
): { width: number } | { height: number } | null {
  if (!width || !height) {
    return { width: MAX_IMAGE_EDGE };
  }
  if (Math.max(width, height) <= MAX_IMAGE_EDGE) {
    return null;
  }
  return width >= height ? { width: MAX_IMAGE_EDGE } : { height: MAX_IMAGE_EDGE };
}

export function base64ByteLength(contentBase64: string): number {
  const padding = contentBase64.endsWith('==') ? 2 : contentBase64.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((contentBase64.length * 3) / 4) - padding);
}

export async function prepareNativeImage(
  uri: string,
  width?: number,
  height?: number,
  filename = 'upload.jpg',
): Promise<PreparedUpload> {
  const resize = resizeForMaxEdge(width, height);
  const manipulated = await Manipulator.manipulateAsync(uri, resize ? [{ resize }] : [], {
    compress: IMAGE_COMPRESS,
    format: Manipulator.SaveFormat.JPEG,
    base64: true,
  });
  if (!manipulated.base64) {
    throw new Error('Görsel hazırlanamadı');
  }
  const size = base64ByteLength(manipulated.base64);
  if (size === 0 || size > MAX_UPLOAD_BYTES) {
    throw new Error('Görsel boyutu sınırı aşıldı');
  }
  return {
    filename,
    mime: 'image/jpeg',
    contentBase64: manipulated.base64,
    width: manipulated.width,
    height: manipulated.height,
  };
}

export function pickBrowserFile(capture: boolean): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/jpeg,image/png,image/webp,application/pdf';
    if (capture) {
      input.setAttribute('capture', 'environment');
    }
    input.onchange = () => resolve(input.files?.[0] ?? null);
    input.click();
  });
}
