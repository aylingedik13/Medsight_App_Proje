import { MAX_IMAGE_EDGE } from '@medsight/shared';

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
    canvas.toBlob((next) => (next ? resolve(next) : reject(new Error('Görsel sıkıştırılamadı'))), 'image/jpeg', 0.86);
  });
  const bytes = new Uint8Array(await blob.arrayBuffer());
  return {
    filename: file.name.replace(/\.[^.]+$/, '') + '.jpg',
    mime: 'image/jpeg',
    contentBase64: bytesToBase64(bytes),
    width,
    height,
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
