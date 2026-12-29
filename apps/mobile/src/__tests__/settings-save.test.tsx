import { themeTokens } from '@medsight/shared';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';

import { SettingsScreen } from '../screens/settings-screen';
import { useAppStore } from '../state/app-store';

const asyncWait = { timeout: 5000 };

jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  default: () => 'light',
}));

describe('ayar kaydı', () => {
  beforeEach(() => {
    cleanup();
    useAppStore.setState({
      locale: 'tr',
      authenticated: true,
      profile: { displayName: 'Ayşe Yılmaz', username: 'ayse_med', branch: 'nursing' },
    });
  });

  afterEach(() => {
    cleanup();
  });

  it('profil kaydı düşünce mesaj ve Tekrar dene gösterir', async () => {
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/me') && !url.includes('/me/')) {
        throw new TypeError('Network request failed');
      }
      return { ok: true, status: 200, json: async () => ({ sessions: [] }) };
    }) as unknown as typeof fetch;

    await render(<SettingsScreen tokens={themeTokens.light} showDevTools={false} />);
    await fireEvent.press(await screen.findByText('Profili kaydet', {}, asyncWait));
    expect((await screen.findAllByText('Profil kaydedilemedi.', {}, asyncWait)).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Tekrar dene').length).toBeGreaterThan(0);
  });

  it('profil kaydı 401 olunca sunucu mesajını gösterir', async () => {
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('/me') && init?.method === 'PATCH') {
        return { ok: false, status: 401, json: async () => ({ error: 'Giriş bilgileri doğrulanamadı' }) };
      }
      return { ok: true, status: 200, json: async () => ({ sessions: [] }) };
    }) as unknown as typeof fetch;

    await render(<SettingsScreen tokens={themeTokens.light} showDevTools={false} />);
    await fireEvent.press(await screen.findByText('Profili kaydet', {}, asyncWait));
    expect((await screen.findAllByText('Giriş bilgileri doğrulanamadı', {}, asyncWait)).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Tekrar dene').length).toBeGreaterThan(0);
  });
});
