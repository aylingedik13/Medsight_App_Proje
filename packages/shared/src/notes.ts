import { z } from 'zod';

export const VAULT_SCHEMA_VERSION = 2;
export const LEGACY_NOTE_SCHEMA_VERSION = 1;

export const noteTagSchema = z.enum(['shift', 'encrypted', 'lesson', 'sigiSummary', 'modelSketch']);
export type NoteTag = z.infer<typeof noteTagSchema>;

export const vaultNoteSchema = z.object({
  schema_version: z.union([z.literal(1), z.literal(2)]),
  id: z.string().min(1),
  title: z.string().optional(),
  body: z.string(),
  pinned: z.boolean().optional(),
  tags: z.array(noteTagSchema).optional(),
  revision: z.number().int().nonnegative().optional(),
  updatedAt: z.number().int().nonnegative().optional(),
  deviceId: z.string().optional(),
  deleted: z.boolean().optional(),
  conflictOf: z.string().optional(),
});

export type VaultNoteInput = z.infer<typeof vaultNoteSchema>;

export type VaultNote = {
  schema_version: typeof VAULT_SCHEMA_VERSION;
  id: string;
  title: string;
  body: string;
  pinned: boolean;
  tags: NoteTag[];
  revision: number;
  updatedAt: number;
  deviceId: string;
  deleted: boolean;
  conflictOf?: string;
};

export const vaultDraftSchema = z.object({
  schema_version: z.union([z.literal(1), z.literal(2)]),
  id: z.string().min(1),
  kind: z.enum(['note', 'comment', 'listing', 'message']).optional(),
  body: z.string(),
  updatedAt: z.number().int().nonnegative().optional(),
  readyToSend: z.boolean().optional(),
});

export type VaultDraft = {
  schema_version: typeof VAULT_SCHEMA_VERSION;
  id: string;
  kind: 'note' | 'comment' | 'listing' | 'message';
  body: string;
  updatedAt: number;
  readyToSend: boolean;
};

export const cachedMaterialSchema = z.object({
  schema_version: z.union([z.literal(1), z.literal(2)]),
  id: z.string().min(1),
  kind: z.enum(['note', 'summary']),
  title: z.string().optional(),
  body: z.string().optional(),
  text: z.string().optional(),
  source_id: z.string().optional(),
});

export type CachedMaterial = {
  schema_version: typeof VAULT_SCHEMA_VERSION;
  id: string;
  kind: 'note' | 'summary';
  title: string;
  body: string;
  sourceId: string;
};

export const notesSyncRequestSchema = z.object({
  schema_version: z.union([z.literal(1), z.literal(2)]),
  deviceId: z.string().min(1),
  notes: z.array(vaultNoteSchema),
});

export type NotesSyncRequest = z.infer<typeof notesSyncRequestSchema>;

export class NoteRejectedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NoteRejectedError';
  }
}

export function titleFromBody(body: string): string {
  const first = body
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => line.length > 0);
  return first && first.length > 0 ? first.slice(0, 80) : 'NOT BAŞLIĞI';
}

export function migrateVaultNote(input: unknown, fallbackDeviceId = 'unknown'): VaultNote {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    throw new NoteRejectedError('Not nesne olmalıdır');
  }
  const record = input as Record<string, unknown>;
  if (!Object.prototype.hasOwnProperty.call(record, 'schema_version')) {
    throw new NoteRejectedError('schema_version yok; kayıt reddedildi');
  }
  const parsed = vaultNoteSchema.safeParse(record);
  if (!parsed.success) {
    throw new NoteRejectedError('Sürümsüz veya bilinmeyen sürümlü not reddedildi');
  }
  const value = parsed.data;
  const body = value.body;
  const migrated: VaultNote = {
    schema_version: VAULT_SCHEMA_VERSION,
    id: value.id,
    title: value.title && value.title.trim().length > 0 ? value.title : titleFromBody(body),
    body,
    pinned: value.pinned ?? false,
    tags: value.tags ?? ['encrypted'],
    revision: value.revision ?? 1,
    updatedAt: value.updatedAt ?? 0,
    deviceId: value.deviceId ?? fallbackDeviceId,
    deleted: value.deleted ?? false,
  };
  if (value.conflictOf) {
    migrated.conflictOf = value.conflictOf;
  }
  return migrated;
}

export function migrateVaultDraft(input: unknown): VaultDraft {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    throw new NoteRejectedError('Taslak nesne olmalıdır');
  }
  const record = input as Record<string, unknown>;
  if (!Object.prototype.hasOwnProperty.call(record, 'schema_version')) {
    throw new NoteRejectedError('schema_version yok; taslak reddedildi');
  }
  const parsed = vaultDraftSchema.safeParse(record);
  if (!parsed.success) {
    throw new NoteRejectedError('Sürümsüz veya bilinmeyen sürümlü taslak reddedildi');
  }
  return {
    schema_version: VAULT_SCHEMA_VERSION,
    id: parsed.data.id,
    kind: parsed.data.kind ?? 'note',
    body: parsed.data.body,
    updatedAt: parsed.data.updatedAt ?? 0,
    readyToSend: parsed.data.readyToSend ?? true,
  };
}

export function migrateCachedMaterial(input: unknown): CachedMaterial {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    throw new NoteRejectedError('Önbellek nesne olmalıdır');
  }
  const record = input as Record<string, unknown>;
  if (!Object.prototype.hasOwnProperty.call(record, 'schema_version')) {
    throw new NoteRejectedError('schema_version yok; önbellek reddedildi');
  }
  const parsed = cachedMaterialSchema.safeParse(record);
  if (!parsed.success) {
    throw new NoteRejectedError('Sürümsüz önbellek kaydı reddedildi');
  }
  const body = parsed.data.body ?? parsed.data.text ?? '';
  return {
    schema_version: VAULT_SCHEMA_VERSION,
    id: parsed.data.id,
    kind: parsed.data.kind,
    title: parsed.data.title && parsed.data.title.trim().length > 0 ? parsed.data.title : titleFromBody(body),
    body,
    sourceId: parsed.data.source_id ?? parsed.data.id,
  };
}

export function searchNotes(notes: VaultNote[], query: string): VaultNote[] {
  const needle = query.trim().toLocaleLowerCase('tr');
  const visible = notes.filter((note) => !note.deleted);
  if (!needle) return visible;
  return visible.filter((note) => {
    const haystack = `${note.title}\n${note.body}\n${note.tags.join(' ')}`.toLocaleLowerCase('tr');
    return haystack.includes(needle);
  });
}

export function pinNote(notes: VaultNote[], id: string, pinned: boolean, now: number, deviceId: string): VaultNote[] {
  return notes.map((note) =>
    note.id === id
      ? {
          ...note,
          pinned,
          revision: note.revision + 1,
          updatedAt: now,
          deviceId,
        }
      : note,
  );
}

export function mergeSyncedNotes(
  local: VaultNote[],
  remote: VaultNote[],
  deviceId: string,
  now: number,
): { notes: VaultNote[]; conflicts: VaultNote[] } {
  const byId = new Map<string, VaultNote>();
  for (const note of local) {
    byId.set(note.id, note);
  }
  const conflicts: VaultNote[] = [];

  for (const incoming of remote) {
    const current = byId.get(incoming.id);
    if (!current) {
      byId.set(incoming.id, incoming);
      continue;
    }
    const sameContent = current.body === incoming.body && current.title === incoming.title && current.pinned === incoming.pinned;
    if (sameContent) {
      byId.set(incoming.id, incoming.revision >= current.revision ? incoming : current);
      continue;
    }
    const otherDeviceWon =
      incoming.deviceId !== deviceId &&
      (incoming.revision > current.revision ||
        (incoming.revision === current.revision && incoming.deviceId !== current.deviceId));
    if (otherDeviceWon) {
      const conflictCopy: VaultNote = {
        ...current,
        id: `${current.id}-conflict-${deviceId}-${now}`,
        title: `${current.title} (çakışma)`,
        pinned: false,
        conflictOf: current.id,
        revision: current.revision,
        updatedAt: now,
        deviceId,
      };
      conflicts.push(conflictCopy);
      byId.set(incoming.id, incoming);
      byId.set(conflictCopy.id, conflictCopy);
      continue;
    }
    if (current.revision > incoming.revision) {
      continue;
    }
    byId.set(incoming.id, incoming.updatedAt >= current.updatedAt ? incoming : current);
  }

  return { notes: [...byId.values()], conflicts };
}

export function storageContainsPlaintext(dump: string, secrets: string[]): boolean {
  return secrets.some((secret) => secret.length > 0 && dump.includes(secret));
}
