import {
  mergeSyncedNotes,
  migrateCachedMaterial,
  migrateVaultDraft,
  migrateVaultNote,
  pinNote,
  searchNotes,
  storageContainsPlaintext,
  titleFromBody,
  VAULT_SCHEMA_VERSION,
  type CachedMaterial,
  type VaultDraft,
  type VaultNote,
} from '@medsight/shared';

import { clearVaultKey, loadOrCreateVaultKey, VaultKeyLossError } from '@/vault/crypto-key';
import type { KeyValueStore } from '@/vault/memory';
import { decryptVaultPayload, encryptVaultPayload } from '@/vault/payload-crypto';

const VAULT_BLOB = 'medsight.vault.blob';

type VaultState = {
  schema_version: typeof VAULT_SCHEMA_VERSION;
  notes: VaultNote[];
  drafts: VaultDraft[];
  cache: CachedMaterial[];
  pendingSync: boolean;
};

export type NotesVault = {
  open: () => Promise<VaultState>;
  list: (query?: string) => Promise<VaultNote[]>;
  upsert: (input: { id?: string; body: string; title?: string; pinned?: boolean; tags?: VaultNote['tags'] }) => Promise<VaultNote>;
  remove: (id: string) => Promise<void>;
  setPinned: (id: string, pinned: boolean) => Promise<void>;
  saveDraft: (body: string, kind?: VaultDraft['kind']) => Promise<VaultDraft>;
  listDrafts: () => Promise<VaultDraft[]>;
  clearDrafts: () => Promise<void>;
  markDraftsReady: () => Promise<void>;
  cacheMaterial: (input: unknown) => Promise<CachedMaterial>;
  readCache: (id: string) => Promise<CachedMaterial | null>;
  syncWithRemote: (remote: VaultNote[]) => Promise<{ notes: VaultNote[]; conflicts: VaultNote[] }>;
  wipe: () => Promise<void>;
  exportBackup: () => Promise<string>;
  restoreBackup: (blob: string) => Promise<void>;
  dumpStorage: () => Promise<string>;
  containsPlaintext: (secrets: string[]) => Promise<boolean>;
  pendingSync: () => Promise<boolean>;
};

function emptyState(): VaultState {
  return {
    schema_version: VAULT_SCHEMA_VERSION,
    notes: [],
    drafts: [],
    cache: [],
    pendingSync: false,
  };
}

export function createNotesVault(options: {
  storage: KeyValueStore;
  keyStore: KeyValueStore;
  deviceId: string;
  now?: () => number;
  createKeyIfMissing?: boolean;
}): NotesVault {
  const now = options.now ?? Date.now;
  let closed = false;
  let tail: Promise<void> = Promise.resolve();

  function enqueue<T>(work: () => Promise<T>): Promise<T> {
    const run = tail.then(work, work);
    tail = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  async function readState(): Promise<{ key: Uint8Array; state: VaultState }> {
    if (closed) {
      return { key: new Uint8Array(32), state: emptyState() };
    }
    const blob = await options.storage.getItem(VAULT_BLOB);
    const key = await loadOrCreateVaultKey(options.keyStore, {
      createIfMissing: options.createKeyIfMissing ?? blob === null,
    });
    if (!blob) {
      return { key, state: emptyState() };
    }
    try {
      const parsed: unknown = JSON.parse(await decryptVaultPayload(key, blob));
      if (!parsed || typeof parsed !== 'object') {
        return { key, state: emptyState() };
      }
      const record = parsed as Record<string, unknown>;
      const notes = Array.isArray(record.notes)
        ? record.notes.map((item) => migrateVaultNote(item, options.deviceId))
        : [];
      const drafts = Array.isArray(record.drafts) ? record.drafts.map((item) => migrateVaultDraft(item)) : [];
      const cache = Array.isArray(record.cache) ? record.cache.map((item) => migrateCachedMaterial(item)) : [];
      return {
        key,
        state: {
          schema_version: VAULT_SCHEMA_VERSION,
          notes,
          drafts,
          cache,
          pendingSync: record.pendingSync === true,
        },
      };
    } catch (error) {
      if (error instanceof VaultKeyLossError) {
        throw error;
      }
      throw new VaultKeyLossError();
    }
  }

  async function writeState(key: Uint8Array, state: VaultState): Promise<void> {
    if (closed) return;
    const payload = await encryptVaultPayload(key, JSON.stringify(state));
    if (closed) return;
    await options.storage.setItem(VAULT_BLOB, payload);
  }

  return {
    open() {
      return enqueue(async () => {
        const { state } = await readState();
        return state;
      });
    },

    list(query = '') {
      return enqueue(async () => {
        const { state } = await readState();
        return searchNotes(state.notes, query);
      });
    },

    upsert(input) {
      return enqueue(async () => {
        const { key, state } = await readState();
        const existing = input.id ? state.notes.find((note) => note.id === input.id) : undefined;
        const body = input.body;
        const note: VaultNote = {
          schema_version: VAULT_SCHEMA_VERSION,
          id: existing?.id ?? input.id ?? `note-${now()}`,
          title: input.title && input.title.trim().length > 0 ? input.title : titleFromBody(body),
          body,
          pinned: input.pinned ?? existing?.pinned ?? false,
          tags: input.tags ?? existing?.tags ?? ['encrypted'],
          revision: (existing?.revision ?? 0) + 1,
          updatedAt: now(),
          deviceId: options.deviceId,
          deleted: false,
        };
        const notes = existing
          ? state.notes.map((item) => (item.id === note.id ? note : item))
          : [note, ...state.notes];
        await writeState(key, { ...state, notes, pendingSync: true });
        return note;
      });
    },

    remove(id) {
      return enqueue(async () => {
        const { key, state } = await readState();
        const notes = state.notes.map((note) =>
          note.id === id
            ? {
                ...note,
                deleted: true,
                revision: note.revision + 1,
                updatedAt: now(),
                deviceId: options.deviceId,
              }
            : note,
        );
        await writeState(key, { ...state, notes, pendingSync: true });
      });
    },

    setPinned(id, pinned) {
      return enqueue(async () => {
        const { key, state } = await readState();
        await writeState(key, {
          ...state,
          notes: pinNote(state.notes, id, pinned, now(), options.deviceId),
          pendingSync: true,
        });
      });
    },

    saveDraft(body, kind = 'note') {
      return enqueue(async () => {
        const { key, state } = await readState();
        const draft: VaultDraft = {
          schema_version: VAULT_SCHEMA_VERSION,
          id: `draft-${now()}`,
          kind,
          body,
          updatedAt: now(),
          readyToSend: false,
        };
        await writeState(key, { ...state, drafts: [draft, ...state.drafts] });
        return draft;
      });
    },

    listDrafts() {
      return enqueue(async () => {
        const { state } = await readState();
        return state.drafts;
      });
    },

    clearDrafts() {
      return enqueue(async () => {
        const { key, state } = await readState();
        await writeState(key, { ...state, drafts: [] });
      });
    },

    markDraftsReady() {
      return enqueue(async () => {
        const { key, state } = await readState();
        await writeState(key, {
          ...state,
          drafts: state.drafts.map((draft) => ({ ...draft, readyToSend: true })),
        });
      });
    },

    cacheMaterial(input) {
      return enqueue(async () => {
        const { key, state } = await readState();
        const material = migrateCachedMaterial(input);
        const cache = [material, ...state.cache.filter((item) => item.id !== material.id)];
        await writeState(key, { ...state, cache });
        return material;
      });
    },

    readCache(id) {
      return enqueue(async () => {
        const { state } = await readState();
        return state.cache.find((item) => item.id === id) ?? null;
      });
    },

    syncWithRemote(remote) {
      return enqueue(async () => {
        const { key, state } = await readState();
        const merged = mergeSyncedNotes(state.notes, remote, options.deviceId, now());
        await writeState(key, {
          ...state,
          notes: merged.notes,
          pendingSync: false,
          drafts: state.drafts.map((draft) => ({ ...draft, readyToSend: true })),
        });
        return merged;
      });
    },

    wipe() {
      return enqueue(async () => {
        closed = true;
        await options.storage.removeItem(VAULT_BLOB);
        await clearVaultKey(options.keyStore);
      });
    },

    exportBackup() {
      return enqueue(async () => {
        if (closed) {
          throw new VaultKeyLossError();
        }
        await readState();
        const blob = await options.storage.getItem(VAULT_BLOB);
        if (!blob) {
          const { key, state } = await readState();
          await writeState(key, state);
          const created = await options.storage.getItem(VAULT_BLOB);
          if (!created) {
            throw new VaultKeyLossError();
          }
          return created;
        }
        return blob;
      });
    },

    restoreBackup(blob) {
      return enqueue(async () => {
        if (closed) {
          throw new VaultKeyLossError();
        }
        const key = await loadOrCreateVaultKey(options.keyStore, { createIfMissing: false });
        try {
          const parsed: unknown = JSON.parse(await decryptVaultPayload(key, blob));
          if (!parsed || typeof parsed !== 'object') {
            throw new VaultKeyLossError();
          }
        } catch (error) {
          if (error instanceof VaultKeyLossError) {
            throw error;
          }
          throw new VaultKeyLossError();
        }
        await options.storage.setItem(VAULT_BLOB, blob);
        await readState();
      });
    },

    dumpStorage() {
      return enqueue(() => options.storage.dump());
    },

    containsPlaintext(secrets) {
      return enqueue(async () => storageContainsPlaintext(await options.storage.dump(), secrets));
    },

    pendingSync() {
      return enqueue(async () => {
        const { state } = await readState();
        return state.pendingSync;
      });
    },
  };
}
