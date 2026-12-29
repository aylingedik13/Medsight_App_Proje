import { probeApiHealth } from '@/auth/session';
import { recordDevError, recordDevHttpError } from '@/state/dev-error';
import { useAppStore } from '@/state/app-store';
import { getNotesVault } from '@/vault/runtime';
import { syncNotesVault } from '@/vault/sync';
import { isNotesSyncError, isSessionAuthError } from '@/vault/sync-errors';

export async function probeConnection(): Promise<void> {
  const { setConnection, setStatusBanner } = useAppStore.getState();
  const health = await probeApiHealth();
  if (!health.ok) {
    if (health.kind === 'http') {
      recordDevHttpError('health', health.status ?? 0);
    } else {
      recordDevError('health', new Error(health.kind));
    }
    setConnection('offline');
    setStatusBanner('offline');
    return;
  }
  setConnection('online');
  try {
    const vault = await getNotesVault();
    await vault.markDraftsReady();
  } catch (error) {
    recordDevError('vault_open', error);
    setStatusBanner('vault');
    return;
  }
  try {
    await syncNotesVault();
    setStatusBanner('none');
  } catch (error) {
    if (isSessionAuthError(error)) {
      recordDevError('session', error);
      setStatusBanner('session');
      return;
    }
    if (isNotesSyncError(error)) {
      recordDevError('notes_sync', error);
      setStatusBanner('sync');
      return;
    }
    recordDevError('vault_open', error);
    setStatusBanner('vault');
  }
}
