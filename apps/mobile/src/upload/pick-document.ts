import { MAX_STUDY_BYTES } from '@medsight/shared';
import * as DocumentPicker from 'expo-document-picker';

export type PickedLecture = {
  filename: string;
  mime: 'application/pdf' | 'text/plain';
  contentBase64: string;
  sizeBytes: number;
};

export async function pickLectureFile(): Promise<PickedLecture | 'denied' | 'too_large' | 'unsupported' | null> {
  try {
    const result = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'text/plain'],
      copyToCacheDirectory: true,
      multiple: false,
    });
    if (result.canceled || !result.assets?.[0]) {
      return null;
    }
    const asset = result.assets[0];
    const filename = asset.name || 'ders.pdf';
    const mime = filename.toLowerCase().endsWith('.txt') ? 'text/plain' : 'application/pdf';
    if (mime === 'application/pdf' && asset.mimeType && asset.mimeType !== 'application/pdf') {
      return 'unsupported';
    }
    const sizeBytes = asset.size ?? 0;
    if (sizeBytes > MAX_STUDY_BYTES) {
      return 'too_large';
    }
    const contentBase64 = await readBase64(asset.uri, asset.file);
    const decodedSize = Math.floor((contentBase64.length * 3) / 4);
    if (decodedSize > MAX_STUDY_BYTES) {
      return 'too_large';
    }
    return { filename, mime, contentBase64, sizeBytes: sizeBytes || decodedSize };
  } catch {
    return 'denied';
  }
}

async function readBase64(uri: string, file?: File): Promise<string> {
  if (file) {
    const buffer = await file.arrayBuffer();
    return bytesToBase64(new Uint8Array(buffer));
  }
  const response = await fetch(uri);
  const buffer = await response.arrayBuffer();
  return bytesToBase64(new Uint8Array(buffer));
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return globalThis.btoa(binary);
}
