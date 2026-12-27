import { z } from 'zod';
import { schemaVersionSchema } from './schema-version.ts';

export const recordKindSchema = z.enum(['case', 'note', 'summary', 'reference']);
export type RecordKind = z.infer<typeof recordKindSchema>;

const versionedBase = {
  schema_version: schemaVersionSchema,
  id: z.string().min(1),
};

export const caseRecordSchema = z.object({
  ...versionedBase,
  title: z.string().min(1),
});

export const noteRecordSchema = z.object({
  ...versionedBase,
  body: z.string(),
  title: z.string().optional().default(''),
});

export const summaryRecordSchema = z.object({
  ...versionedBase,
  source_id: z.string().min(1),
  text: z.string(),
  title: z.string().optional().default(''),
});

export const referenceRecordSchema = z.object({
  ...versionedBase,
  citation: z.string().min(1),
  url: z.string().url().optional(),
});

export const recordSchemaByKind = {
  case: caseRecordSchema,
  note: noteRecordSchema,
  summary: summaryRecordSchema,
  reference: referenceRecordSchema,
} as const;

export type CaseRecord = z.infer<typeof caseRecordSchema>;
export type NoteRecord = z.infer<typeof noteRecordSchema>;
export type SummaryRecord = z.infer<typeof summaryRecordSchema>;
export type ReferenceRecord = z.infer<typeof referenceRecordSchema>;
export type VersionedRecord = CaseRecord | NoteRecord | SummaryRecord | ReferenceRecord;

export class RecordRejectedError extends Error {
  readonly issues: string[];

  constructor(message: string, issues: string[] = []) {
    super(message);
    this.name = 'RecordRejectedError';
    this.issues = issues;
  }
}

export function migrateVersionedRecord(kind: unknown, input: unknown): Record<string, unknown> {
  const parsedKind = recordKindSchema.safeParse(kind);
  if (!parsedKind.success) {
    throw new RecordRejectedError('Bilinmeyen kayıt türü');
  }
  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    throw new RecordRejectedError('Kayıt nesne olmalıdır');
  }
  const record = { ...(input as Record<string, unknown>) };
  if (!Object.prototype.hasOwnProperty.call(record, 'schema_version')) {
    throw new RecordRejectedError('schema_version yok; kayıt reddedildi');
  }
  if (record.schema_version === 1) {
    if (parsedKind.data === 'note' && (record.title === undefined || record.title === null)) {
      record.title = '';
    }
    if (parsedKind.data === 'summary' && (record.title === undefined || record.title === null)) {
      record.title = '';
    }
    if (parsedKind.data === 'case' && (record.title === undefined || record.title === null)) {
      throw new RecordRejectedError('Sürümsüz veya bilinmeyen sürümlü kayıt reddedildi');
    }
  }
  return record;
}

export function parseVersionedRecord(kind: unknown, input: unknown): VersionedRecord {
  const parsedKind = recordKindSchema.safeParse(kind);
  if (!parsedKind.success) {
    throw new RecordRejectedError('Bilinmeyen kayıt türü');
  }

  const record = migrateVersionedRecord(kind, input);
  const schema = recordSchemaByKind[parsedKind.data];
  const parsed = schema.safeParse(record);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((issue) => issue.message);
    throw new RecordRejectedError('Sürümsüz veya bilinmeyen sürümlü kayıt reddedildi', issues);
  }

  return parsed.data;
}
