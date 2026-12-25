import {
  detectMimeFromMagic,
  MAX_UPLOAD_BYTES,
  stripJpegExif,
  type AllowedUploadMime,
} from '@medsight/shared';
import { randomUUID } from 'node:crypto';

export type QuarantineRecord = {
  id: string;
  ownerId: string;
  filename: string;
  mime: AllowedUploadMime;
  bytes: Uint8Array;
  status: 'quarantine' | 'released' | 'rejected';
  createdAt: number;
};

export class UploadError extends Error {
  readonly status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = 'UploadError';
    this.status = status;
  }
}

export function decodeBase64(content: string): Uint8Array {
  try {
    return Uint8Array.from(Buffer.from(content, 'base64'));
  } catch {
    throw new UploadError('Dosya içeriği okunamadı');
  }
}

export function createUploadStore(now: () => number = Date.now) {
  const files = new Map<string, QuarantineRecord>();

  return {
    accept(input: {
      ownerId: string;
      filename: string;
      declaredMime: AllowedUploadMime;
      bytes: Uint8Array;
    }): QuarantineRecord {
      if (input.bytes.byteLength === 0 || input.bytes.byteLength > MAX_UPLOAD_BYTES) {
        throw new UploadError('Dosya boyutu geçersiz');
      }
      const magic = detectMimeFromMagic(input.bytes);
      if (!magic || magic !== input.declaredMime) {
        throw new UploadError('Dosya türü içerikle uyuşmuyor');
      }
      const cleaned = magic === 'image/jpeg' ? stripJpegExif(input.bytes) : input.bytes;
      const record: QuarantineRecord = {
        id: randomUUID(),
        ownerId: input.ownerId,
        filename: input.filename,
        mime: magic,
        bytes: cleaned,
        status: 'quarantine',
        createdAt: now(),
      };
      files.set(record.id, record);
      return record;
    },
    get(id: string) {
      return files.get(id);
    },
    release(id: string) {
      const current = files.get(id);
      if (!current) {
        throw new UploadError('Dosya bulunamadı', 404);
      }
      current.status = 'released';
      files.set(id, current);
      return current;
    },
    reject(id: string) {
      const current = files.get(id);
      if (!current) {
        throw new UploadError('Dosya bulunamadı', 404);
      }
      current.status = 'rejected';
      files.set(id, current);
      return current;
    },
  };
}

export type UploadStore = ReturnType<typeof createUploadStore>;
