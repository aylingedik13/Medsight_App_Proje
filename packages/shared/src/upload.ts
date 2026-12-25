import { z } from 'zod';
import { schemaVersionSchema } from './schema-version.ts';

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
export const MAX_IMAGE_EDGE = 1600;
export const allowedUploadMimes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'] as const;
export type AllowedUploadMime = (typeof allowedUploadMimes)[number];

export const uploadRequestSchema = z.object({
  schema_version: schemaVersionSchema,
  filename: z.string().trim().min(1).max(180),
  mime: z.enum(allowedUploadMimes),
  contentBase64: z.string().min(8).max(12_000_000),
});

export const publishRequestSchema = z.object({
  schema_version: schemaVersionSchema,
  text: z.string().max(20_000).optional(),
  uploadId: z.string().min(8).max(80).optional(),
  visibility: z.enum(['private', 'public']),
  license: z.string().trim().max(40).optional(),
  sourceUrl: z.string().trim().max(500).optional(),
});

export type UploadRequest = z.infer<typeof uploadRequestSchema>;
export type PublishRequest = z.infer<typeof publishRequestSchema>;

export function detectMimeFromMagic(bytes: Uint8Array): AllowedUploadMime | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return 'image/png';
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }
  if (bytes.length >= 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
    return 'application/pdf';
  }
  return null;
}

export function stripJpegExif(bytes: Uint8Array): Uint8Array {
  if (detectMimeFromMagic(bytes) !== 'image/jpeg') {
    return bytes;
  }
  const out: number[] = [0xff, 0xd8];
  let offset = 2;
  while (offset + 3 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      break;
    }
    const marker = bytes[offset + 1] ?? 0;
    if (marker === 0xda) {
      for (let i = offset; i < bytes.length; i += 1) {
        out.push(bytes[i] ?? 0);
      }
      return Uint8Array.from(out);
    }
    const size = ((bytes[offset + 2] ?? 0) << 8) + (bytes[offset + 3] ?? 0);
    const next = offset + 2 + size;
    const isExif = marker === 0xe1 || marker === 0xed || marker === 0xe2;
    if (!isExif) {
      for (let i = offset; i < next && i < bytes.length; i += 1) {
        out.push(bytes[i] ?? 0);
      }
    }
    offset = next;
  }
  return bytes;
}

export function jpegHasExif(bytes: Uint8Array): boolean {
  if (detectMimeFromMagic(bytes) !== 'image/jpeg') {
    return false;
  }
  let offset = 2;
  while (offset + 3 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      return false;
    }
    const marker = bytes[offset + 1] ?? 0;
    if (marker === 0xda) {
      return false;
    }
    if (marker === 0xe1) {
      return true;
    }
    const size = ((bytes[offset + 2] ?? 0) << 8) + (bytes[offset + 3] ?? 0);
    offset += 2 + size;
  }
  return false;
}
