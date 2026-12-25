import { z } from 'zod';
import { checkLicenseAndSource } from './license.ts';
import { schemaVersionSchema } from './schema-version.ts';
import { poolScopes, poolStatuses, type PoolScope, type PoolStatus } from './sigi.ts';

export const poolOrigins = ['seed', 'chat', 'share', 'admin', 'contribution'] as const;
export type PoolOrigin = (typeof poolOrigins)[number];

export const poolQualityFlags = [
  'contradiction',
  'duplicate',
  'missing_citation_id',
  'broken_link',
  'retracted',
  'stale_year',
  'invalid_license',
] as const;
export type PoolQualityFlag = (typeof poolQualityFlags)[number];

export type PoolQualityRecord = {
  id: string;
  title: string;
  excerpt: string;
  topic: string;
  doi: string;
  pmid: string;
  url: string;
  license: string;
  year: number;
  status: PoolStatus;
  scope: PoolScope;
  retracted: boolean;
  linkOk: boolean;
};

export const poolRecordViewSchema = z.object({
  schema_version: schemaVersionSchema,
  id: z.string().min(1),
  title: z.string().min(1),
  excerpt: z.string().min(1),
  status: z.enum(poolStatuses),
  scope: z.enum(poolScopes),
  origin: z.enum(poolOrigins),
  license: z.string().min(1),
  sourceUrl: z.string().min(1),
  doi: z.string().optional(),
  pmid: z.string().optional(),
  flagged: z.boolean(),
  qualityFlags: z.array(z.enum(poolQualityFlags)),
  reviewNote: z.string().optional(),
  updatedAt: z.number().int().nonnegative(),
});
export type PoolRecordView = z.infer<typeof poolRecordViewSchema>;

export const poolMineResponseSchema = z.object({
  schema_version: schemaVersionSchema,
  pending: z.number().int().nonnegative(),
  approved: z.number().int().nonnegative(),
  rejected: z.number().int().nonnegative(),
  records: z.array(poolRecordViewSchema),
});
export type PoolMineResponse = z.infer<typeof poolMineResponseSchema>;

export const poolReviewQueueSchema = z.object({
  schema_version: schemaVersionSchema,
  records: z.array(poolRecordViewSchema),
  contradictions: z.array(z.string().min(1)),
  duplicates: z.array(z.string().min(1)),
});
export type PoolReviewQueue = z.infer<typeof poolReviewQueueSchema>;

export const poolAuditEventSchema = z.object({
  schema_version: schemaVersionSchema,
  id: z.string().min(1),
  at: z.number().int().nonnegative(),
  actorPseudonym: z.string().min(1),
  action: z.string().min(1),
  detail: z.string().min(1),
});
export type PoolAuditEvent = z.infer<typeof poolAuditEventSchema>;

export const poolAuditListSchema = z.object({
  schema_version: schemaVersionSchema,
  events: z.array(poolAuditEventSchema),
});
export type PoolAuditList = z.infer<typeof poolAuditListSchema>;

export const poolFromChatSchema = z.object({
  schema_version: schemaVersionSchema,
  title: z.string().trim().min(1).max(300),
  text: z.string().trim().min(1).max(20_000),
  sourceUrl: z.string().url(),
  license: z.string().trim().min(1),
  doi: z.string().trim().min(1).optional(),
  pmid: z.string().trim().min(1).optional(),
});
export type PoolFromChatInput = z.infer<typeof poolFromChatSchema>;

export const poolFromShareSchema = poolFromChatSchema;
export type PoolFromShareInput = z.infer<typeof poolFromShareSchema>;

export const poolRefreshResultSchema = z.object({
  schema_version: schemaVersionSchema,
  checked: z.number().int().nonnegative(),
  flagged: z.array(z.string().min(1)),
  contradictions: z.array(z.string().min(1)),
  duplicates: z.array(z.string().min(1)),
  refreshedAt: z.number().int().nonnegative(),
});
export type PoolRefreshResult = z.infer<typeof poolRefreshResultSchema>;

function normalizeKey(value: string): string {
  return value.trim().toLocaleLowerCase('tr');
}

function uniqueFlags(flags: PoolQualityFlag[]): PoolQualityFlag[] {
  return [...new Set(flags)];
}

export function inspectPoolRecord(record: PoolQualityRecord, now = Date.now()): PoolQualityFlag[] {
  const flags = new Set<PoolQualityFlag>();
  const year = new Date(now).getUTCFullYear();
  if (!record.doi.trim() && !record.pmid.trim()) {
    flags.add('missing_citation_id');
  }
  if (record.retracted) {
    flags.add('retracted');
  }
  if (!record.linkOk || !record.url.startsWith('https://')) {
    flags.add('broken_link');
  }
  if (record.year > year || record.year < 1900) {
    flags.add('stale_year');
  }
  if (!checkLicenseAndSource({ license: record.license, sourceUrl: record.url }).allowed) {
    flags.add('invalid_license');
  }
  return [...flags];
}

export function findPoolDuplicates(records: PoolQualityRecord[]): string[] {
  const pairs: string[] = [];
  for (let i = 0; i < records.length; i += 1) {
    for (let j = i + 1; j < records.length; j += 1) {
      const left = records[i];
      const right = records[j];
      if (!left || !right) continue;
      const sameDoi = Boolean(left.doi.trim()) && normalizeKey(left.doi) === normalizeKey(right.doi);
      const samePmid = Boolean(left.pmid.trim()) && left.pmid.trim() === right.pmid.trim();
      const sameTitleUrl =
        normalizeKey(left.title) === normalizeKey(right.title) && normalizeKey(left.url) === normalizeKey(right.url);
      if (sameDoi || samePmid || sameTitleUrl) {
        pairs.push(`${left.id}:${right.id}`);
      }
    }
  }
  return pairs;
}

export function findPoolContradictions(records: PoolQualityRecord[]): string[] {
  const pairs: string[] = [];
  const approved = records.filter((record) => record.status === 'onayli' && record.scope === 'genel');
  for (let i = 0; i < approved.length; i += 1) {
    for (let j = i + 1; j < approved.length; j += 1) {
      const left = approved[i];
      const right = approved[j];
      if (!left || !right) continue;
      if (left.topic === right.topic && left.excerpt !== right.excerpt && left.doi !== right.doi) {
        pairs.push(`${left.id}:${right.id}`);
      }
    }
  }
  return pairs;
}

export function runPoolQualityPass(
  records: PoolQualityRecord[],
  now = Date.now(),
): {
  flagsById: Record<string, PoolQualityFlag[]>;
  flagged: string[];
  contradictions: string[];
  duplicates: string[];
} {
  const flagsById: Record<string, PoolQualityFlag[]> = {};
  for (const record of records) {
    flagsById[record.id] = inspectPoolRecord(record, now);
  }
  const contradictions = findPoolContradictions(records);
  const duplicates = findPoolDuplicates(records);
  for (const pair of contradictions) {
    const [left, right] = pair.split(':');
    if (left) flagsById[left] = uniqueFlags([...(flagsById[left] ?? []), 'contradiction']);
    if (right) flagsById[right] = uniqueFlags([...(flagsById[right] ?? []), 'contradiction']);
  }
  for (const pair of duplicates) {
    const [left, right] = pair.split(':');
    if (left) flagsById[left] = uniqueFlags([...(flagsById[left] ?? []), 'duplicate']);
    if (right) flagsById[right] = uniqueFlags([...(flagsById[right] ?? []), 'duplicate']);
  }
  const flagged = Object.entries(flagsById)
    .filter(([, flags]) => flags.length > 0)
    .map(([id]) => id);
  return { flagsById, flagged, contradictions, duplicates };
}
