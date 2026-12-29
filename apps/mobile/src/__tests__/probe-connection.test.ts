import { probeApiHealth } from '../auth/session';
import { clearLastDevError, getLastDevError } from '../state/dev-error';
import { useAppStore } from '../state/app-store';
import { probeConnection } from '../vault/probe-connection';
import { getNotesVault } from '../vault/runtime';
import { syncNotesVault } from '../vault/sync';
import { NotesSyncError } from '../vault/sync-errors';

jest.mock('../auth/session', () => ({
  probeApiHealth: jest.fn(),
}));

jest.mock('../vault/runtime', () => ({
  getNotesVault: jest.fn(),
}));

jest.mock('../vault/sync', () => ({
  syncNotesVault: jest.fn(),
}));

const mockedHealth = probeApiHealth as jest.MockedFunction<typeof probeApiHealth>;
const mockedVault = getNotesVault as jest.MockedFunction<typeof getNotesVault>;
const mockedSync = syncNotesVault as jest.MockedFunction<typeof syncNotesVault>;

describe('bağlantı yoklaması', () => {
  beforeEach(() => {
    clearLastDevError();
    useAppStore.setState({ connection: 'online', statusBanner: 'none' });
    mockedHealth.mockReset();
    mockedVault.mockReset();
    mockedSync.mockReset();
    mockedHealth.mockResolvedValue({ ok: true, status: 200 });
    mockedVault.mockResolvedValue({
      markDraftsReady: async () => undefined,
    } as Awaited<ReturnType<typeof getNotesVault>>);
    mockedSync.mockResolvedValue({ conflicts: 0, wiped: false });
  });

  it('sağlık hatasında bağlantı bandını açar', async () => {
    mockedHealth.mockResolvedValue({ ok: false, kind: 'network' });
    await probeConnection();
    expect(useAppStore.getState().connection).toBe('offline');
    expect(useAppStore.getState().statusBanner).toBe('offline');
    expect(getLastDevError()).toEqual({ step: 'health', name: 'Error', message: 'network' });
  });

  it('kasa hatasında bağlantıyı kesmez', async () => {
    mockedVault.mockRejectedValue(Object.assign(new Error('AES-256 için Web Crypto yok'), { name: 'VaultCryptoError' }));
    await probeConnection();
    expect(useAppStore.getState().connection).toBe('online');
    expect(useAppStore.getState().statusBanner).toBe('vault');
    expect(getLastDevError()?.step).toBe('vault_open');
    expect(getLastDevError()?.name).toBe('VaultCryptoError');
    expect(mockedSync).not.toHaveBeenCalled();
  });

  it('senkron HTTP hatasında senkron bandını açar', async () => {
    mockedSync.mockRejectedValue(new NotesSyncError(500));
    await probeConnection();
    expect(useAppStore.getState().connection).toBe('online');
    expect(useAppStore.getState().statusBanner).toBe('sync');
    expect(getLastDevError()?.step).toBe('notes_sync');
  });

  it('401 için oturum bandını açar', async () => {
    mockedSync.mockRejectedValue(new NotesSyncError(401));
    await probeConnection();
    expect(useAppStore.getState().connection).toBe('online');
    expect(useAppStore.getState().statusBanner).toBe('session');
    expect(getLastDevError()?.step).toBe('session');
  });
});
