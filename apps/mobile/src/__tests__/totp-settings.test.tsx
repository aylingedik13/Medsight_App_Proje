import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import IndexScreen from '../app/index';
import { writeLegalAccepted } from '../auth/legal-consent';
import { useAppStore } from '../state/app-store';

jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  default: () => 'light',
}));

jest.mock('../i18n/detect-device-locale', () => ({
  detectDeviceLocale: jest.fn(() => 'tr'),
}));

describe('2FA sonuç mesajı', () => {
  afterEach(() => {
    cleanup();
  });

  it('yanlış kodda mesajı düğmenin yanında gösterir ve yenileme yapmaz', async () => {
    await writeLegalAccepted(true);
    let refreshCalls = 0;
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/auth/refresh')) {
        refreshCalls += 1;
        return { ok: false, status: 401, json: async () => ({ error: 'Giriş bilgileri doğrulanamadı' }) };
      }
      if (url.includes('/auth/2fa/setup')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            secret: 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ',
            otpauthUrl:
              'otpauth://totp/MEDSIGHT:ayse@example.com?secret=GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ&issuer=MEDSIGHT',
            qrDataUrl: 'data:image/png;base64,aaa',
          }),
        };
      }
      if (url.includes('/auth/2fa/enable')) {
        return { ok: false, status: 401, json: async () => ({ error: 'totp_rejected' }) };
      }
      if (url.endsWith('/me') || url.includes('/me?')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            id: 'user-1',
            username: 'ayse_med',
            displayName: 'Ayşe Yılmaz',
            declaredRole: 'student',
            role: 'user',
            branch: 'nursing',
            classYear: null,
            status: 'active',
            totpEnabled: false,
            academicApproved: false,
            email: 'ayse@example.com',
            phone: null,
          }),
        };
      }
      return { ok: true, status: 200, json: async () => ({ sessions: [], items: [] }) };
    }) as unknown as typeof fetch;

    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'settings' });
    await render(<IndexScreen />);
    await fireEvent.press(await screen.findByText('2FA kur'));
    await waitFor(() => {
      expect(screen.getByText('Kodu onayla')).toBeTruthy();
    });
    await fireEvent.changeText(screen.getByLabelText('Doğrulama kodu'), '000000');
    await fireEvent.press(screen.getByText('Kodu onayla'));
    expect(await screen.findByText('Kod geçersiz, saatini kontrol et ve yeni kodu dene')).toBeTruthy();
    expect(refreshCalls).toBe(0);
  });
});
