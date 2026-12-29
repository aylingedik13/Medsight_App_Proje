import { migrateVaultNote, type VaultNote } from '@medsight/shared';

import { apiFetch, getDeviceId } from '@/auth/session';
import { getNotesVault } from '@/vault/runtime';
import { NotesSyncError } from '@/vault/sync-errors';

export async function syncNotesVault(): Promise<{ conflicts: number; wiped: boolean }> {
  const vault = await getNotesVault();
  const deviceId = await getDeviceId();
  const local = await vault.list();
  const response = await apiFetch('/notes/sync', {
    method: 'POST',
    headers: { 'x-device-id': deviceId },
    body: JSON.stringify({
      schema_version: 2,
      deviceId,
      notes: local,
    }),
  });
  if (!response.ok) {
    throw new NotesSyncError(response.status);
  }
  const body: unknown = await response.json();
  const notes =
    body && typeof body === 'object' && 'notes' in body && Array.isArray(body.notes)
      ? body.notes.map((item) => migrateVaultNote(item, deviceId))
      : [];
  const merged = await vault.syncWithRemote(notes);
  return { conflicts: merged.conflicts.length, wiped: false };
}

export async function pullNotesIfOnline(): Promise<VaultNote[]> {
  const vault = await getNotesVault();
  return vault.list();
}
