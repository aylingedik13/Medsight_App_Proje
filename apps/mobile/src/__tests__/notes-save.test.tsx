import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import IndexScreen from '../app/index';
import { writeLegalAccepted } from '../auth/legal-consent';
import { useAppStore } from '../state/app-store';
import { getNotesVault } from '../vault/runtime';

jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  default: () => 'light',
}));

jest.mock('../i18n/detect-device-locale', () => ({
  detectDeviceLocale: jest.fn(() => 'tr'),
}));

jest.mock('../vault/runtime', () => {
  const actual = jest.requireActual('../vault/runtime') as typeof import('../vault/runtime');
  return {
    ...actual,
    getNotesVault: jest.fn(actual.getNotesVault),
  };
});

const mockedVault = getNotesVault as jest.MockedFunction<typeof getNotesVault>;
const asyncWait = { timeout: 5000 };

describe('Notlarım kayıt', () => {
  beforeEach(async () => {
    cleanup();
    mockedVault.mockReset();
    const actual = jest.requireActual('../vault/runtime') as typeof import('../vault/runtime');
    mockedVault.mockImplementation(actual.getNotesVault);
    useAppStore.setState({
      locale: 'tr',
      onboardingComplete: true,
      authenticated: true,
      route: 'myNotes',
      connection: 'online',
      profile: { displayName: 'Ayşe Yılmaz', username: 'ayse_med', branch: 'nursing' },
    });
    await writeLegalAccepted(true);
    globalThis.fetch = jest.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ dueCount: 0, reminderEnabled: true, cards: [] }),
    })) as unknown as typeof fetch;
  });

  afterEach(() => {
    cleanup();
  });

  it('boş kayıtta mesaj gösterir', async () => {
    await render(<IndexScreen />);
    await fireEvent.press(screen.getByText('Ekle'));
    expect(await screen.findByText('Kaydetmek için bir not yazın.', {}, asyncWait)).toBeTruthy();
  });

  it('Ekle notu kaydeder', async () => {
    await render(<IndexScreen />);
    const field = screen.getByLabelText('Hızlı yapıştır: nöbet veya ders notunu buraya yapıştır');
    await fireEvent.changeText(field, 'Servis notu ekle');
    await fireEvent.press(screen.getByText('Ekle'));
    await waitFor(() => {
      expect(field.props.value).toBe('');
      expect(screen.getAllByText('Servis notu ekle').length).toBeGreaterThan(0);
    }, asyncWait);
  });

  it('Sabitle sabitlenenlere yazar', async () => {
    await render(<IndexScreen />);
    const field = screen.getByLabelText('Hızlı yapıştır: nöbet veya ders notunu buraya yapıştır');
    await fireEvent.changeText(field, 'Nöbet notu sabitle');
    await fireEvent.press(screen.getByText('Sabitle'));
    await waitFor(() => {
      expect(field.props.value).toBe('');
      expect(screen.getAllByText('Nöbet notu sabitle').length).toBeGreaterThan(0);
    }, asyncWait);
    expect(screen.getAllByText('Nöbet').length).toBeGreaterThan(0);
  });

  it('kayıt düşünce mesaj ve Tekrar dene gösterir', async () => {
    mockedVault.mockRejectedValue(new Error('vault down'));
    await render(<IndexScreen />);
    await fireEvent.changeText(screen.getByLabelText('Hızlı yapıştır: nöbet veya ders notunu buraya yapıştır'), 'Kayıt denemesi');
    await fireEvent.press(screen.getByText('Sabitle'));
    expect(await screen.findByText('Not kaydedilemedi.', {}, asyncWait)).toBeTruthy();
    expect(screen.getByText('Tekrar dene')).toBeTruthy();
  });
});
