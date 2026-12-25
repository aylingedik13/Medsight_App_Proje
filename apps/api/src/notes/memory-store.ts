import type { VaultNote } from '@medsight/shared';

export type StoredNote = VaultNote & { ownerId: string };

export type NotesStore = {
  listByOwner: (ownerId: string) => StoredNote[];
  get: (ownerId: string, id: string) => StoredNote | undefined;
  upsert: (note: StoredNote) => void;
  deleteByOwner: (ownerId: string) => void;
};

export function createNotesMemoryStore(): NotesStore {
  const notes = new Map<string, StoredNote>();

  function key(ownerId: string, id: string): string {
    return `${ownerId}:${id}`;
  }

  return {
    listByOwner(ownerId) {
      return [...notes.values()].filter((note) => note.ownerId === ownerId && !note.deleted);
    },
    get(ownerId, id) {
      return notes.get(key(ownerId, id));
    },
    upsert(note) {
      notes.set(key(note.ownerId, note.id), note);
    },
    deleteByOwner(ownerId) {
      for (const [entryKey, note] of notes) {
        if (note.ownerId === ownerId) {
          notes.delete(entryKey);
        }
      }
    },
  };
}
