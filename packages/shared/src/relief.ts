import { z } from 'zod';
import { decodeBase64Bytes, latin1FromBytes } from './study.ts';
import { schemaVersionSchema } from './schema-version.ts';
import {
  allowedUploadMimes,
  detectMimeFromMagic,
  MAX_UPLOAD_BYTES,
  stripJpegExif,
  type AllowedUploadMime,
} from './upload.ts';

export const RELIEF_SCHEMA_VERSION = 1;
export const RELIEF_CONFIDENCE_MIN = 0.8;
export const RELIEF_DAILY_LIMIT = 3;
export const RELIEF_JOB_COST_USD = 0.02;
export const RELIEF_JOB_MAX_USD = 0.05;
export const RELIEF_GRID_SIZE = 8;
export const RELIEF_APPROX_LABEL_TR = 'Yaklaşık görselleştirme';
export const RELIEF_APPROX_LABEL_EN = 'Approximate visualization';
export const RELIEF_NOT_ANATOMY_TR = 'Bu sonuç anatomik referans değildir.';
export const RELIEF_NOT_ANATOMY_EN = 'This result is not an anatomical reference.';

export const reliefJobStatuses = ['queued', 'running', 'done', 'failed', 'cancelled', 'timeout'] as const;
export type ReliefJobStatus = (typeof reliefJobStatuses)[number];

export const reliefRejectReasons = [
  'too_large',
  'unsupported',
  'pii',
  'face',
  'uncertain',
  'low_confidence',
  'quota',
  'cost_cap',
  'timeout',
  'cancelled',
] as const;
export type ReliefRejectReason = (typeof reliefRejectReasons)[number];

export const reliefJobRequestSchema = z.object({
  schema_version: schemaVersionSchema,
  filename: z.string().trim().min(1).max(180),
  mime: z.enum(allowedUploadMimes),
  contentBase64: z.string().min(8).max(12_000_000),
  source: z.enum(['camera', 'gallery', 'pdf']).optional(),
});

export type ReliefJobRequest = z.infer<typeof reliefJobRequestSchema>;

export type ReliefScene = {
  schema_version: typeof RELIEF_SCHEMA_VERSION;
  labelTr: typeof RELIEF_APPROX_LABEL_TR;
  labelEn: typeof RELIEF_APPROX_LABEL_EN;
  anatomicalReference: false;
  confidence: number;
  ratio: number;
  width: number;
  height: number;
  grid: number[][];
};

export type ReliefInspectResult =
  | {
      ok: true;
      mime: AllowedUploadMime;
      bytes: Uint8Array;
      width: number;
      height: number;
      ratio: number;
      confidence: number;
    }
  | { ok: false; reason: ReliefRejectReason };

export function inspectReliefInput(input: {
  filename: string;
  mime: string;
  contentBase64: string;
}): ReliefInspectResult {
  let bytes: Uint8Array;
  try {
    bytes = decodeBase64Bytes(input.contentBase64);
  } catch {
    return { ok: false, reason: 'unsupported' };
  }
  if (bytes.byteLength > MAX_UPLOAD_BYTES) {
    return { ok: false, reason: 'too_large' };
  }
  const detected = detectMimeFromMagic(bytes);
  if (!detected || detected !== input.mime) {
    return { ok: false, reason: 'unsupported' };
  }
  const cleaned = detected === 'image/jpeg' ? stripJpegExif(bytes) : bytes;
  const size = readMediaSize(cleaned, detected);
  const confidence = estimateReliefConfidence(cleaned);
  return {
    ok: true,
    mime: detected,
    bytes: cleaned,
    width: size.width,
    height: size.height,
    ratio: size.height === 0 ? 1 : Number((size.width / size.height).toFixed(3)),
    confidence,
  };
}

export function canPresentRelief(confidence: number, faces: number | 'failed' | 'uncertain'): boolean {
  return faces === 0 && confidence >= RELIEF_CONFIDENCE_MIN;
}

export function reliefApproxLabel(locale: 'tr' | 'en'): string {
  return locale === 'en' ? RELIEF_APPROX_LABEL_EN : RELIEF_APPROX_LABEL_TR;
}

export function buildReliefScene(input: {
  bytes: Uint8Array;
  width: number;
  height: number;
  ratio: number;
  confidence: number;
}): ReliefScene {
  return {
    schema_version: RELIEF_SCHEMA_VERSION,
    labelTr: RELIEF_APPROX_LABEL_TR,
    labelEn: RELIEF_APPROX_LABEL_EN,
    anatomicalReference: false,
    confidence: Number(input.confidence.toFixed(3)),
    ratio: input.ratio,
    width: input.width,
    height: input.height,
    grid: buildReliefGrid(input.bytes),
  };
}

export function estimateReliefConfidence(bytes: Uint8Array): number {
  if (bytes.byteLength < 32) {
    return 0.2;
  }
  const sample = Math.min(bytes.byteLength, 4096);
  let sum = 0;
  let sumSq = 0;
  const seen = new Set<number>();
  for (let i = 0; i < sample; i += 1) {
    const value = bytes[i] ?? 0;
    sum += value;
    sumSq += value * value;
    seen.add(value);
  }
  const mean = sum / sample;
  const variance = Math.max(0, sumSq / sample - mean * mean);
  const uniqueRatio = seen.size / 256;
  const score = Math.min(1, variance / 1800 + uniqueRatio * 0.55);
  return Number(score.toFixed(3));
}

export function pdfTextHint(bytes: Uint8Array): string {
  return latin1FromBytes(bytes).slice(0, 20_000);
}

function buildReliefGrid(bytes: Uint8Array): number[][] {
  const grid: number[][] = [];
  const step = Math.max(1, Math.floor(bytes.byteLength / (RELIEF_GRID_SIZE * RELIEF_GRID_SIZE)));
  for (let row = 0; row < RELIEF_GRID_SIZE; row += 1) {
    const line: number[] = [];
    for (let col = 0; col < RELIEF_GRID_SIZE; col += 1) {
      const index = Math.min(bytes.byteLength - 1, (row * RELIEF_GRID_SIZE + col) * step);
      line.push(Number((((bytes[index] ?? 0) / 255) * 1).toFixed(3)));
    }
    grid.push(line);
  }
  return grid;
}

function readMediaSize(bytes: Uint8Array, mime: AllowedUploadMime): { width: number; height: number } {
  if (mime === 'image/png' && bytes.byteLength >= 24) {
    return {
      width: readU32(bytes, 16),
      height: readU32(bytes, 20),
    };
  }
  if (mime === 'image/jpeg') {
    const jpeg = readJpegSize(bytes);
    if (jpeg) return jpeg;
  }
  if (mime === 'application/pdf') {
    return { width: 1200, height: 900 };
  }
  return { width: 800, height: 600 };
}

function readJpegSize(bytes: Uint8Array): { width: number; height: number } | null {
  let offset = 2;
  while (offset + 8 < bytes.byteLength) {
    if (bytes[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    const marker = bytes[offset + 1] ?? 0;
    if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
      return {
        height: ((bytes[offset + 5] ?? 0) << 8) + (bytes[offset + 6] ?? 0),
        width: ((bytes[offset + 7] ?? 0) << 8) + (bytes[offset + 8] ?? 0),
      };
    }
    if (marker === 0xd8 || marker === 0xd9) {
      offset += 2;
      continue;
    }
    const size = ((bytes[offset + 2] ?? 0) << 8) + (bytes[offset + 3] ?? 0);
    if (size < 2) break;
    offset += 2 + size;
  }
  return null;
}

function readU32(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] ?? 0) << 24) |
    ((bytes[offset + 1] ?? 0) << 16) |
    ((bytes[offset + 2] ?? 0) << 8) |
    (bytes[offset + 3] ?? 0)
  );
}
