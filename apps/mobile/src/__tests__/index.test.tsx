import { seedBranchCatalog, t } from '@medsight/shared';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { useWindowDimensions } from 'react-native';

import IndexScreen from '../app/index';
import { useAppStore } from '../state/app-store';

jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  default: () => 'light',
}));

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  default: jest.fn(() => ({ width: 390, height: 844, scale: 2, fontScale: 1 })),
}));

const mockedDimensions = useWindowDimensions as unknown as jest.Mock;

function resetStore() {
  useAppStore.setState({
    locale: 'tr',
    themeOverride: null,
    onboardingComplete: false,
    onboardingStep: 'language',
    selectedDepartments: [],
    customDepartments: [],
    drawerOpen: false,
    route: 'home',
    feedChip: 'all',
    screenStatus: 'ready',
    connection: 'online',
    sigiAdminUpload: true,
    authenticated: true,
    profile: { displayName: 'Ayşe Yılmaz', username: 'ayse_med', branch: 'nursing' },
  });
}

describe('Faz 01 kabuk', () => {
  beforeEach(() => {
    resetStore();
    mockedDimensions.mockReturnValue({ width: 390, height: 844, scale: 2, fontScale: 1 });
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/branches') && !url.includes('suggest')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            schema_version: 1,
            categories: ['lisans', 'onlisans', 'health_worker', 'other'],
            branches: seedBranchCatalog,
          }),
        };
      }
      if (url.includes('/sigi/pool/')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            schema_version: 1,
            pending: 1,
            approved: 0,
            rejected: 0,
            records: [
              {
                schema_version: 1,
                id: 'cand-1',
                title: 'Karaciğer lobları',
                excerpt: 'Karaciğer sağ ve sol lobdan oluşur.',
                status: 'inceleme_bekliyor',
                scope: 'genel',
                origin: 'chat',
                license: 'cc-by',
                sourceUrl: 'https://example.edu/liver',
                flagged: false,
                qualityFlags: [],
                updatedAt: 1,
              },
            ],
            contradictions: [],
            duplicates: [],
          }),
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({ notes: [], conflicts: [], displayName: 'Ayşe Yılmaz', username: 'ayse_med' }),
      };
    }) as unknown as typeof fetch;
  });

  afterEach(() => {
    cleanup();
  });

  it('ilk açılışta dil ve bölüm seçimi gösterir', async () => {
    await render(<IndexScreen />);
    expect(screen.getByText('Dilinizi seçin')).toBeTruthy();
    await fireEvent.press(screen.getByText('Devam'));
    expect(screen.getByText('Bölümünü seç')).toBeTruthy();
    expect(screen.getByText('MEDSIGHT eğitim amaçlıdır; tanı veya tedavi koymaz.')).toBeTruthy();
    await waitFor(() => {
      expect(screen.getByText('Önce kategoriyi seçin')).toBeTruthy();
    });
    expect(screen.getByText('Lisans')).toBeTruthy();
    expect(screen.getByText('Ön lisans')).toBeTruthy();
    expect(screen.getByText('Sağlık çalışanı')).toBeTruthy();
    expect(screen.getByText('Diğer / Meraklı')).toBeTruthy();
    await fireEvent.press(screen.getByText('Ön lisans'));
    expect(screen.getByLabelText('Branş ara')).toBeTruthy();
    expect(screen.getByText('Anestezi')).toBeTruthy();
    expect(screen.getByText('Listede yok, ekle')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Branş ara'), 'anestezi');
    expect(screen.getByText('Anestezi')).toBeTruthy();
    expect(screen.queryByText('Diyaliz')).toBeNull();
  });

  it('ana kabukta menü, çipler ve Takip et vardır', async () => {
    useAppStore.setState({ onboardingComplete: true });
    await render(<IndexScreen />);
    expect(screen.getByLabelText('Menüyü aç')).toBeTruthy();
    expect(screen.getByText('MEDSIGHT')).toBeTruthy();
    expect(screen.queryByText('Hemşirelik')).toBeNull();
    expect(screen.getByText('Tümü')).toBeTruthy();
    expect(screen.getAllByText('Takip et').length).toBeGreaterThan(0);
    expect(screen.getByText('MEDSIGHT eğitim amaçlıdır; tanı veya tedavi koymaz.')).toBeTruthy();
  });

  it('çekmece faz maddeleri ile görsel grupları birlikte gösterir', async () => {
    useAppStore.setState({ onboardingComplete: true });
    await render(<IndexScreen />);
    await fireEvent.press(screen.getByLabelText('Menüyü aç'));
    expect(screen.getByText('ÖĞREN')).toBeTruthy();
    expect(screen.getByText('Kataloglar')).toBeTruthy();
    expect(screen.getByText('Ders Notları')).toBeTruthy();
    expect(screen.getByText('Sigi hakkı bugün')).toBeTruthy();
    expect(screen.getByText('Açık · Koyu')).toBeTruthy();
    await fireEvent.press(screen.getAllByLabelText('Menüyü kapat')[0]);
    expect(useAppStore.getState().drawerOpen).toBe(false);
  });

  it('bilinmeyen dil İngilizceye düşer', () => {
    expect(t('de', 'follow')).toBe('Follow');
  });

  it('320 px genişlikte ana eylemler görünür kalır', async () => {
    mockedDimensions.mockReturnValue({ width: 320, height: 640, scale: 2, fontScale: 2 });
    useAppStore.setState({ onboardingComplete: true });
    await render(<IndexScreen />);
    expect(screen.getByLabelText('Menüyü aç')).toBeTruthy();
    expect(screen.getByLabelText('Ana sayfa')).toBeTruthy();
    expect(screen.getByText('Tümü')).toBeTruthy();
  });

  it('döndürmede seçili çip korunur', async () => {
    useAppStore.setState({ onboardingComplete: true });
    const view = await render(<IndexScreen />);
    await fireEvent.press(screen.getByLabelText('Vaka'));
    mockedDimensions.mockReturnValue({ width: 844, height: 390, scale: 2, fontScale: 1 });
    await view.rerender(<IndexScreen />);
    expect(useAppStore.getState().feedChip).toBe('case');
  });

  it('dokunma hedefleri 44 yüksekliğindedir', async () => {
    useAppStore.setState({ onboardingComplete: true });
    await render(<IndexScreen />);
    const menu = screen.getByLabelText('Menüyü aç');
    expect(menu.props.style).toEqual(expect.objectContaining({ minWidth: 44, minHeight: 44 }));
  });

  it('yükleniyor durumunu gösterir', async () => {
    useAppStore.setState({ onboardingComplete: true, screenStatus: 'loading' });
    await render(<IndexScreen />);
    expect(screen.getAllByText('Yükleniyor').length).toBeGreaterThan(0);
  });

  it('hata durumunda yeniden dene gösterir', async () => {
    useAppStore.setState({ onboardingComplete: true, screenStatus: 'error' });
    await render(<IndexScreen />);
    expect(screen.getByText('İçerik yüklenemedi')).toBeTruthy();
    expect(screen.getByText('Tekrar dene')).toBeTruthy();
  });

  it('çevrimdışı durumunu gösterir', async () => {
    globalThis.fetch = jest.fn(async () => {
      throw new Error('offline');
    }) as unknown as typeof fetch;
    useAppStore.setState({ onboardingComplete: true, connection: 'offline' });
    await render(<IndexScreen />);
    expect(screen.getByText('Bağlantı yok. Kayıtlı notlar salt okunur açılır.')).toBeTruthy();
    expect(screen.getByText('Tekrar Dene')).toBeTruthy();
    expect(screen.getByText('Tümü')).toBeTruthy();
  });

  it('boş içerik durumunu gösterir', async () => {
    useAppStore.setState({ onboardingComplete: true, feedChip: 'article', screenStatus: 'ready' });
    await render(<IndexScreen />);
    expect(screen.getByText('Henüz içerik yok')).toBeTruthy();
  });

  it('çekmece klavye ve kapat düğmesiyle kapanır', async () => {
    useAppStore.setState({ onboardingComplete: true });
    await render(<IndexScreen />);
    await fireEvent.press(screen.getByLabelText('Menüyü aç'));
    expect(screen.getByText('Kataloglar')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Menüyü kapat'));
    await waitFor(() => {
      expect(useAppStore.getState().drawerOpen).toBe(false);
    });
  });

  it('profil ekranı tasarım alanlarını gösterir', async () => {
    useAppStore.setState({
      onboardingComplete: true,
      authenticated: true,
      route: 'profile',
      selectedDepartments: ['anesthesia'],
    });
    await render(<IndexScreen />);
    expect(screen.getByText('Ayşe Yılmaz')).toBeTruthy();
    expect(screen.getByText('@ayse_med')).toBeTruthy();
    expect(screen.getByText('Beyan, doğrulanmadı')).toBeTruthy();
    expect(screen.getByText('Anestezi')).toBeTruthy();
    expect(screen.queryByText('anesthesia')).toBeNull();
    expect(screen.getByText('Profili düzenle')).toBeTruthy();
    expect(screen.getByText('Doğrulamayı yönet')).toBeTruthy();
    expect(screen.getByText('Ayarlar ve gizlilik')).toBeTruthy();
  });

  it('oturum yoksa giriş ekranını gösterir', async () => {
    useAppStore.setState({ onboardingComplete: true, authenticated: false, profile: null });
    await render(<IndexScreen />);
    await waitFor(() => {
      expect(screen.getAllByText('Giriş yap').length).toBeGreaterThan(0);
    });
    expect(screen.getByText('MEDSIGHT eğitim amaçlıdır; tanı veya tedavi koymaz.')).toBeTruthy();
  });

  it('notlarım ekranı tasarım alanlarını ve eğitim uyarısını gösterir', async () => {
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'myNotes' });
    await render(<IndexScreen />);
    expect(screen.getAllByText('Notlarım').length).toBeGreaterThan(0);
    expect(screen.getByText('Sabitle')).toBeTruthy();
    expect(screen.getByText('Sabitlenenler')).toBeTruthy();
    expect(screen.getByText('Tümü')).toBeTruthy();
    expect(screen.getByText('MEDSIGHT eğitim amaçlıdır; tanı veya tedavi koymaz.')).toBeTruthy();
  });

  it('not yükleme ekranında izin ve eğitim uyarısı görünür', async () => {
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'myNotes' });
    await render(<IndexScreen />);
    await fireEvent.press(screen.getByText('Dosya yükle'));
    expect(screen.getByText('Galeriden seç')).toBeTruthy();
    expect(screen.getByText('Kamera ile çek')).toBeTruthy();
    expect(screen.getByText('MEDSIGHT eğitim amaçlıdır; tanı veya tedavi koymaz.')).toBeTruthy();
  });

  it('silme işlemi açık onay ister', async () => {
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'settings' });
    await render(<IndexScreen />);
    await fireEvent.press(screen.getByText('Hesabı sil'));
    expect(screen.getByText('Silme talebi 30 gün geri alınabilir. Onaylıyor musunuz?')).toBeTruthy();
  });

  it('havuz ekranında mobilde yalnızca durum görünür', async () => {
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'pool' });
    await render(<IndexScreen />);
    await waitFor(() => {
      expect(screen.getByText('Havuz durumu')).toBeTruthy();
    });
    await waitFor(() => {
      expect(screen.getByText('Mobilde yalnızca öneri durumu görünür. Onay web panelindedir.')).toBeTruthy();
    });
    expect(screen.getByText('Karaciğer lobları')).toBeTruthy();
    expect(screen.queryByText('Onayla')).toBeNull();
    expect(screen.getByText('MEDSIGHT eğitim amaçlıdır; tanı veya tedavi koymaz.')).toBeTruthy();
  });

  it('havuz ekranı boş durumda yer tutucu gösterir', async () => {
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/sigi/pool/')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ schema_version: 1, pending: 0, approved: 0, rejected: 0, records: [] }),
        };
      }
      return { ok: true, status: 200, json: async () => ({}) };
    }) as unknown as typeof fetch;
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'pool' });
    await render(<IndexScreen />);
    await waitFor(() => {
      expect(screen.getByText('Henüz havuz öneriniz yok.')).toBeTruthy();
    });
  });

  it('havuz ekranı yükleme hatasında yeniden dene gösterir', async () => {
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/sigi/pool/')) {
        return { ok: false, status: 500, json: async () => ({ error: 'fail' }) };
      }
      return { ok: true, status: 200, json: async () => ({}) };
    }) as unknown as typeof fetch;
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'pool' });
    await render(<IndexScreen />);
    await waitFor(() => {
      expect(screen.getByText('İçerik yüklenemedi')).toBeTruthy();
    });
    expect(screen.getByText('Tekrar dene')).toBeTruthy();
  });

  it('havuz ekranı çevrimdışıyken kayıt yüklemez', async () => {
    globalThis.fetch = jest.fn(async () => {
      throw new Error('offline');
    }) as unknown as typeof fetch;
    useAppStore.setState({
      onboardingComplete: true,
      authenticated: true,
      route: 'pool',
      connection: 'offline',
    });
    await render(<IndexScreen />);
    expect(screen.getByText('Havuz durumu')).toBeTruthy();
    expect(screen.getByText('Çevrimdışısınız')).toBeTruthy();
    expect(screen.queryByText('Karaciğer lobları')).toBeNull();
  });

  it('Sigi ekranında eğitim uyarısı ve kaynak rozeti alanları vardır', async () => {
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'sigi' });
    await render(<IndexScreen />);
    expect(screen.getByText('Sigi')).toBeTruthy();
    expect(screen.getByText('Eğitim amaçlı yardımcı · tanı koymaz')).toBeTruthy();
    expect(screen.getByText('Eğitim amaçlıdır; tanı veya tedavi değildir.')).toBeTruthy();
    expect(screen.getByText('MEDSIGHT eğitim amaçlıdır; tanı veya tedavi koymaz.')).toBeTruthy();
    expect(screen.getByLabelText("Sigi'ye sor")).toBeTruthy();
  });

  it('%200 yazı boyutunda havuz durumu görünür kalır', async () => {
    mockedDimensions.mockReturnValue({ width: 390, height: 844, scale: 2, fontScale: 2 });
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'pool' });
    await render(<IndexScreen />);
    await waitFor(() => {
      expect(screen.getByText('Havuz durumu')).toBeTruthy();
    });
    expect(screen.getAllByText('Paylaşımdan havuza öner').length).toBeGreaterThan(0);
    expect(screen.getByText('MEDSIGHT eğitim amaçlıdır; tanı veya tedavi koymaz.')).toBeTruthy();
  });

  it('%200 yazı boyutunda profil eylemleri görünür kalır', async () => {
    mockedDimensions.mockReturnValue({ width: 390, height: 844, scale: 2, fontScale: 2 });
    useAppStore.setState({
      onboardingComplete: true,
      authenticated: true,
      route: 'profile',
      selectedDepartments: ['anesthesia'],
    });
    await render(<IndexScreen />);
    expect(screen.getByText('Profili düzenle')).toBeTruthy();
    expect(screen.getByText('Doğrulamayı yönet')).toBeTruthy();
    expect(screen.getByText('Ayarlar ve gizlilik')).toBeTruthy();
    expect(screen.getAllByLabelText('Profil').length).toBeGreaterThan(0);
  });
});
