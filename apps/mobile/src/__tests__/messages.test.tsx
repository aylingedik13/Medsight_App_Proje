import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { MessagesScreen } from '../screens/messages-screen';
import { useAppStore } from '../state/app-store';
import { themeTokens } from '@medsight/shared';

jest.mock('../auth/session', () => ({
  apiFetch: jest.fn(),
}));

jest.mock('../vault/drafts', () => ({
  keepDraft: jest.fn(async () => undefined),
  latestDraft: jest.fn(async () => ''),
}));

jest.mock('../upload/listing-photo', () => ({
  pickListingCamera: jest.fn(async () => ({ status: 'canceled' })),
  pickListingGallery: jest.fn(async () => ({ status: 'canceled' })),
  openAppSettings: jest.fn(async () => undefined),
}));

jest.mock('../upload/pick-document', () => ({
  pickLectureFile: jest.fn(async () => null),
}));

const { apiFetch } = jest.requireMock('../auth/session') as { apiFetch: jest.Mock };

describe('Mesajlar ekranı', () => {
  afterEach(() => {
    useAppStore.setState({ messagePane: 'list', messageThreadId: null });
    cleanup();
    jest.clearAllMocks();
  });

  it('yaş onayı yoksa bilgilendirme gösterir', async () => {
    apiFetch.mockResolvedValue({
      ok: true,
      json: async () => ({ schema_version: 1, allowed: false, adultConfirmed: false, mediaEnabled: false }),
    });
    useAppStore.setState({ messagePane: 'list', locale: 'tr' });
    await render(<MessagesScreen tokens={themeTokens.light} />);
    await waitFor(() => {
      expect(screen.getByText('Mesajlaşma yalnızca 18 yaşını onaylamış hesaplara açıktır.')).toBeTruthy();
    });
  });

  it('istek listesini ve kabul düğmesini gösterir', async () => {
    apiFetch.mockImplementation(async (path: string) => {
      if (path === '/dm/access') {
        return { ok: true, json: async () => ({ allowed: true, adultConfirmed: true, mediaEnabled: false }) };
      }
      if (path === '/dm/requests') {
        return {
          ok: true,
          json: async () => ({
            requests: [
              {
                id: 'req-1',
                hidden: false,
                preview: 'Merhaba',
                peer: { id: 'u2', username: 'mert_med', displayName: 'Mert Kaya', deleted: false, branch: 'nursing', classYear: 2 },
              },
            ],
            restricted: [],
          }),
        };
      }
      return { ok: true, json: async () => ({}) };
    });
    useAppStore.setState({ messagePane: 'requests', locale: 'tr' });
    await render(<MessagesScreen tokens={themeTokens.light} />);
    await waitFor(() => {
      expect(screen.getByText('Mert Kaya')).toBeTruthy();
    });
    expect(screen.getByText('Kabul et')).toBeTruthy();
    fireEvent.press(screen.getByText('Kabul et'));
  });

  it('engellenen hesapları listeler ve engeli kaldırır', async () => {
    apiFetch.mockImplementation(async (path: string) => {
      if (path === '/dm/access') {
        return { ok: true, json: async () => ({ allowed: true, adultConfirmed: true, mediaEnabled: false }) };
      }
      if (path === '/dm/blocks') {
        return {
          ok: true,
          json: async () => ({
            blocked: [
              { id: 'u2', username: 'mert_med', displayName: 'Mert Kaya', deleted: false, branch: 'nursing', classYear: 2 },
            ],
          }),
        };
      }
      if (path === '/dm/unblock') {
        return { ok: true, json: async () => ({ blocked: false, threadId: 't1' }) };
      }
      return { ok: true, json: async () => ({}) };
    });
    useAppStore.setState({ messagePane: 'blocked', locale: 'tr' });
    await render(<MessagesScreen tokens={themeTokens.light} />);
    await waitFor(() => {
      expect(screen.getByText('Mert Kaya')).toBeTruthy();
    });
    expect(screen.getByText('Engeli kaldır')).toBeTruthy();
    fireEvent.press(screen.getByText('Engeli kaldır'));
    await waitFor(() => {
      expect(apiFetch).toHaveBeenCalledWith('/dm/unblock', expect.objectContaining({ method: 'POST' }));
    });
  });

  it('engellenen kişi yazınca engeli belli etmeyen mesaj gösterir', async () => {
    apiFetch.mockImplementation(async (path: string) => {
      if (path === '/dm/access') {
        return { ok: true, json: async () => ({ allowed: true, adultConfirmed: true, mediaEnabled: false }) };
      }
      if (path === '/dm/threads/t1') {
        return {
          ok: true,
          json: async () => ({
            messages: [],
            peer: { id: 'u2', username: 'mert_med', displayName: 'Mert Kaya', deleted: false, branch: 'nursing', classYear: 2 },
            typing: false,
            muted: false,
            status: 'open',
          }),
        };
      }
      if (path === '/dm/threads/t1/read' || path === '/dm/threads/t1/typing') {
        return { ok: true, json: async () => ({}) };
      }
      if (path === '/dm/threads/t1/messages') {
        return {
          ok: false,
          json: async () => ({ error: 'Mesaj şu anda gönderilemedi. Lütfen daha sonra tekrar deneyin.' }),
        };
      }
      return { ok: true, json: async () => ({}) };
    });
    useAppStore.setState({ messagePane: 'thread', messageThreadId: 't1', locale: 'tr' });
    await render(<MessagesScreen tokens={themeTokens.light} />);
    await waitFor(() => {
      expect(screen.getByText('Mert Kaya')).toBeTruthy();
    });
    fireEvent.changeText(screen.getByLabelText('Mesaj yaz'), 'Merhaba');
    fireEvent.press(screen.getByLabelText('Gönder'));
    await waitFor(() => {
      expect(screen.getByText('Mesaj şu anda gönderilemedi. Lütfen daha sonra tekrar deneyin.')).toBeTruthy();
    });
    expect(screen.queryByText(/engel/i)).toBeNull();
  });
});
