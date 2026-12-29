import { themeTokens } from '@medsight/shared';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';

import IndexScreen from '../app/index';
import { writeLegalAccepted } from '../auth/legal-consent';
import { SettingsScreen } from '../screens/settings-screen';
import { clearLastDevError, recordDevError, recordDevStep } from '../state/dev-error';
import { useAppStore } from '../state/app-store';

const asyncWait = { timeout: 5000 };

jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  default: () => 'light',
}));

jest.mock('../i18n/detect-device-locale', () => ({
  detectDeviceLocale: jest.fn(() => 'tr'),
}));

describe('geliştirici bilgisi', () => {
  beforeEach(async () => {
    cleanup();
    clearLastDevError();
    useAppStore.setState({
      locale: 'tr',
      onboardingComplete: true,
      authenticated: true,
      route: 'settings',
      profile: { displayName: 'Ayşe Yılmaz', username: 'ayse_med', branch: 'nursing' },
    });
    await writeLegalAccepted(true);
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/health')) {
        return { ok: true, status: 200, json: async () => ({ ok: true }) };
      }
      return { ok: true, status: 200, json: async () => ({ sessions: [] }) };
    }) as unknown as typeof fetch;
  });

  afterEach(() => {
    cleanup();
  });

  it('geliştirmede API adresini ve deneme sonucunu gösterir', async () => {
    await render(<IndexScreen />);
    expect(await screen.findByText('Geliştirici bilgisi', {}, asyncWait)).toBeTruthy();
    expect(screen.getByText(/API adresi:/)).toBeTruthy();
    await fireEvent.press(screen.getByText('Bağlantıyı dene'));
    expect(await screen.findByText('Sunucu yanıt verdi · 200', {}, asyncWait)).toBeTruthy();
  });

  it('üretimde geliştirici bilgisini gizler', async () => {
    await render(<SettingsScreen tokens={themeTokens.light} showDevTools={false} />);
    expect(await screen.findByText('Hesap ve güvenlik', {}, asyncWait)).toBeTruthy();
    expect(screen.queryByText('Geliştirici bilgisi')).toBeNull();
    expect(screen.queryByText('Bağlantıyı dene')).toBeNull();
  });

  it('ağ hatasında türü yazar', async () => {
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/health')) {
        throw new TypeError('Network request failed');
      }
      return { ok: true, status: 200, json: async () => ({ sessions: [] }) };
    }) as unknown as typeof fetch;
    await render(<IndexScreen />);
    await fireEvent.press(await screen.findByText('Bağlantıyı dene', {}, asyncWait));
    expect(await screen.findByText('Ağ hatası', {}, asyncWait)).toBeTruthy();
  });

  it('son adımı geliştirici bilgisinde gösterir', async () => {
    recordDevStep('editor_open');
    await render(<IndexScreen />);
    expect(await screen.findByText('Son adım: editor_open', {}, asyncWait)).toBeTruthy();
  });

  it('son hatayı adım, ad ve mesajla gösterir', async () => {
    recordDevError('vault_open', Object.assign(new Error('AES-256 için Web Crypto yok'), { name: 'VaultCryptoError' }));
    await render(<IndexScreen />);
    expect(await screen.findByText('Son hata: vault_open / VaultCryptoError / AES-256 için Web Crypto yok', {}, asyncWait)).toBeTruthy();
  });
});
