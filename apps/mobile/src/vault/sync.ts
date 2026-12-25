import { migrateVaultNote, type VaultNote } from '@medsight/shared';

import { apiFetch, getDeviceId } from '@/auth/session';
import { getNotesVault, wipeNotesVault } from '@/vault/runtime';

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
  if (response.status === 401) {
    await wipeNotesVault();
    return { conflicts: 0, wiped: true };
  }
  if (!response.ok) {
    throw new Error('sync-failed');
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
