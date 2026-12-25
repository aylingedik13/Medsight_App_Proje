import {
  mergeSyncedNotes,
  migrateVaultNote,
  notesSyncRequestSchema,
  type VaultNote,
} from '@medsight/shared';
import { AuthError, type IdentityService } from '../identity/service.ts';
import type { NotesStore, StoredNote } from './memory-store.ts';

function stripOwner(note: StoredNote): VaultNote {
  return {
    schema_version: note.schema_version,
    id: note.id,
    title: note.title,
    body: note.body,
    pinned: note.pinned,
    tags: note.tags,
    revision: note.revision,
    updatedAt: note.updatedAt,
    deviceId: note.deviceId,
    deleted: note.deleted,
    ...(note.conflictOf ? { conflictOf: note.conflictOf } : {}),
  };
}

export function createNotesService(store: NotesStore, identity: IdentityService) {
  function requireOwner(accessToken: string | undefined) {
    return identity.requireUser(accessToken).user;
  }

  return {
    store,

    list(accessToken: string | undefined): VaultNote[] {
      const user = requireOwner(accessToken);
      return store.listByOwner(user.id).map((note) => stripOwner(note));
    },

    sync(accessToken: string | undefined, input: unknown): { notes: VaultNote[]; conflicts: VaultNote[] } {
      const user = requireOwner(accessToken);
      const parsed = notesSyncRequestSchema.parse(input);
      const incoming = parsed.notes.map((note) => migrateVaultNote(note, parsed.deviceId));
      const local = store.listByOwner(user.id).map((note) => stripOwner(note));
      const merged = mergeSyncedNotes(incoming, local, parsed.deviceId, Date.now());

      for (const note of incoming) {
        const existing = store.get(user.id, note.id);
        if (existing && existing.ownerId !== user.id) {
          throw new AuthError('Kayıt bulunamadı', 404);
        }
        if (!existing || note.revision > existing.revision) {
          store.upsert({ ...note, ownerId: user.id });
          continue;
        }
        if (
          existing &&
          note.revision === existing.revision &&
          note.deviceId === existing.deviceId &&
          note.body === existing.body
        ) {
          store.upsert({ ...note, ownerId: user.id });
        }
      }

      for (const conflict of merged.conflicts) {
        store.upsert({ ...conflict, ownerId: user.id });
      }

      return {
        notes: store.listByOwner(user.id).map((note) => stripOwner(note)),
        conflicts: merged.conflicts,
      };
    },

    wipeOwner(ownerId: string) {
      store.deleteByOwner(ownerId);
    },
  };
}

export type NotesService = ReturnType<typeof createNotesService>;
