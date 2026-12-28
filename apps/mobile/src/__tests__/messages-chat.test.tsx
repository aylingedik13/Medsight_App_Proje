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

describe('Sohbet ekranı', () => {
  afterEach(() => {
    cleanup();
    useAppStore.setState({ messagePane: 'list', messageThreadId: null });
    jest.clearAllMocks();
  });

  it('kamera ve ek menüsünü gösterir, medya kapalıyken uyarır', async () => {
    apiFetch.mockImplementation(async (path: string) => {
      if (path === '/dm/access') {
        return { ok: true, json: async () => ({ allowed: true, adultConfirmed: true, mediaEnabled: false }) };
      }
      if (path === '/dm/threads/t1') {
        return {
          ok: true,
          json: async () => ({
            messages: [
              {
                id: 'm1',
                mine: false,
                text: 'Kalp notu',
                replyPreview: null,
                createdAt: 1,
                read: false,
                kind: 'card',
                card: { kind: 'note', title: 'Kalbin dört odağı' },
              },
            ],
            peer: {
              id: 'u2',
              username: 'zeynep_med',
              displayName: 'Zeynep K.',
              deleted: false,
              branch: 'nursing',
              classYear: 3,
            },
            typing: false,
            muted: false,
            status: 'open',
            mediaEnabled: false,
          }),
        };
      }
      return { ok: true, json: async () => ({}) };
    });
    useAppStore.setState({ messagePane: 'thread', messageThreadId: 't1', locale: 'tr' });
    await render(<MessagesScreen tokens={themeTokens.light} />);
    await waitFor(
      () => {
        expect(screen.getByText('Zeynep K.')).toBeTruthy();
      },
      { timeout: 10000 },
    );
    expect(screen.getByText('Kalbin dört odağı')).toBeTruthy();
    expect(screen.getByLabelText('Kamera')).toBeTruthy();
    expect(screen.getByLabelText('Ekle')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Ekle'));
    await waitFor(() => {
      expect(screen.getByText('Galeriden seç')).toBeTruthy();
    });
    expect(
      screen.getByText(
        'Hasta, kimlik veya kişisel sağlık bilgisi içeren görsel paylaşma. Yüz, kimlik, hasta adı veya protokol numarası şüphesi olan görseller gönderilmez.',
      ),
    ).toBeTruthy();
    fireEvent.press(screen.getByText('Galeriden seç'));
    await waitFor(() => {
      expect(screen.getByText('Medya paylaşımı kapalıdır. Yalnızca metin gönderilebilir.')).toBeTruthy();
    });
  });
});
