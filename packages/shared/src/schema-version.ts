import { z } from 'zod';

export const CURRENT_SCHEMA_VERSION = 1;
export const KNOWN_SCHEMA_VERSIONS = [1] as const;

export type KnownSchemaVersion = (typeof KNOWN_SCHEMA_VERSIONS)[number];

export const schemaVersionSchema = z
  .number({ error: 'schema_version zorunludur' })
  .int()
  .refine((value): value is KnownSchemaVersion =>
    (KNOWN_SCHEMA_VERSIONS as readonly number[]).includes(value),
  {
    message: 'Bilinmeyen schema_version',
  });

export function isKnownSchemaVersion(value: unknown): value is KnownSchemaVersion {
  return schemaVersionSchema.safeParse(value).success;
}
