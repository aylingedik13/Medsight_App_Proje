import AsyncStorage from '@react-native-async-storage/async-storage';
import { formatLocaleCurrency, seedBranchCatalog, t } from '@medsight/shared';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Platform, useWindowDimensions } from 'react-native';

import IndexScreen from '../app/index';
import { writeLegalAccepted } from '../auth/legal-consent';
import { useAppStore } from '../state/app-store';
import { pickListingCamera, pickListingGallery } from '../upload/listing-photo';

jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  default: () => 'light',
}));

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  default: jest.fn(() => ({ width: 390, height: 844, scale: 2, fontScale: 1 })),
}));

jest.mock('../upload/listing-photo', () => ({
  pickListingGallery: jest.fn(),
  pickListingCamera: jest.fn(),
  openAppSettings: jest.fn(async () => undefined),
}));

jest.mock('../i18n/detect-device-locale', () => ({
  detectDeviceLocale: jest.fn(() => 'tr'),
}));

const mockedPickGallery = pickListingGallery as jest.MockedFunction<typeof pickListingGallery>;
const mockedPickCamera = pickListingCamera as jest.MockedFunction<typeof pickListingCamera>;

const mockedDimensions = useWindowDimensions as unknown as jest.Mock;

function demoFeed(chip: string | null) {
  const animation = {
    schema_version: 1,
    id: 'demo-post-anim01',
    kind: 'animation',
    title: 'Kardiyak fizyoloji animasyonu',
    text: 'Kalp döngüsü eğitim örneği.',
    author: {
      id: 'demo-author-ayse',
      username: 'ornek_hemsire',
      displayName: 'Örnek Hemşire',
      branch: 'nursing',
      classYear: 2,
      academicApproved: true,
    },
    likeCount: 0,
    commentCount: 0,
    saveCount: 0,
    shareCount: 0,
    liked: false,
    saved: false,
    following: false,
    hasMedia: false,
    sensitive: false,
    piiCleared: true,
    createdAt: 2,
    visibility: 'visible',
  };
  const sampleCase = {
    ...animation,
    id: 'demo-post-case01',
    kind: 'case',
    title: 'Hassas görsel',
    text: 'Hasta bilgisi içermediği doğrulandı.',
    author: {
      ...animation.author,
      id: 'demo-author-mert',
      username: 'ornek_ogrenci',
      displayName: 'Örnek Öğrenci',
      branch: 'medicine',
      classYear: 4,
    },
    sensitive: true,
    createdAt: 1,
  };
  const items =
    chip === 'article' ? [] : chip === 'case' ? [sampleCase] : chip === 'animation' ? [animation] : [animation, sampleCase];
  return { schema_version: 1, items, nextCursor: null };
}

async function resetStore() {
  useAppStore.setState({
    locale: 'tr',
    themeOverride: null,
    onboardingComplete: false,
    onboardingStep: 'department',
    selectedDepartments: [],
    customDepartments: [],
    drawerOpen: false,
    route: 'home',
    feedChip: 'all',
    screenStatus: 'ready',
    connection: 'online',
    statusBanner: 'none',
    sigiAdminUpload: true,
    anatomySceneId: 'heart',
    anatomyQuery: 'kalp',
    staffTool: 'guides',
    radarFocusItemId: null,
    plantCellNoteId: null,
    routeStack: [],
    detailBack: null,
    authenticated: true,
    profile: { displayName: 'Ayşe Yılmaz', username: 'ayse_med', branch: 'nursing' },
    themePreference: 'system',
    fontScale: 1,
    sigiReplyLocale: 'tr',
    quietHours: false,
  });
  await AsyncStorage.clear();
  await writeLegalAccepted(true);
}

describe('Faz 01 kabuk', () => {
  beforeEach(async () => {
    await resetStore();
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
      if (url.includes('/billing/status')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            schema_version: 1,
            plan: 'free',
            status: 'none',
            store: null,
            productId: null,
            expiresAt: null,
            dailyUsed: 0,
            dailyLimit: 20,
            monthlyUsed: 0,
            monthlyLimit: 200,
            quotaExceeded: false,
            priceUsd: 4.99,
            products: [{ id: 'medsight.pro.monthly', plan: 'pro', priceUsd: 4.99, period: 'month' }],
          }),
        };
      }
      if (url.endsWith('/me') || url.includes('/me?')) {
        return {
          ok: false,
          status: 401,
          json: async () => ({ error: 'Oturum yok' }),
        };
      }
      if (url.includes('/sigi/pool/audit')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ schema_version: 1, events: [] }),
        };
      }
      if (url.includes('/feed/stories')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ schema_version: 1, stories: [] }),
        };
      }
      if (url.includes('/feed?') || url.endsWith('/feed')) {
        const chip = url.includes('chip=') ? new URL(url, 'http://local.test').searchParams.get('chip') : 'all';
        return {
          ok: true,
          status: 200,
          json: async () => demoFeed(chip),
        };
      }
      if (url.includes('/sigi/pool/candidates')) {
        return {
          ok: true,
          status: 201,
          json: async () => ({
            schema_version: 1,
            id: 'admin-1',
            status: 'onayli',
            scope: 'genel',
            chunks: 3,
            piiClear: true,
            licenseOk: true,
            sourceChecked: true,
            duplicate: false,
            metadataOnly: false,
            reasons: [],
            filename: 'dalak.pdf',
            sizeBytes: 2_400_000,
            pageCount: 12,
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

  it('ilk açılışta oturum yoksa giriş ekranını gösterir', async () => {
    useAppStore.setState({ authenticated: false, profile: null, onboardingComplete: false });
    await render(<IndexScreen />);
    await waitFor(() => {
      expect(screen.getAllByText('Giriş yap').length).toBeGreaterThan(0);
    });
    expect(screen.queryByText('Bölümünü seç')).toBeNull();
    expect(screen.getByText('MEDSIGHT eğitim amaçlıdır; tanı veya tedavi koymaz.')).toBeTruthy();
  });

  it('girişten sonra bölüm seçimi gösterir', async () => {
    useAppStore.setState({
      authenticated: true,
      onboardingComplete: false,
      profile: { displayName: 'Ayşe Yılmaz', username: 'ayse_med' },
    });
    await render(<IndexScreen />);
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

  it('bölüm seçimini hesaba kaydeder', async () => {
    const patches: unknown[] = [];
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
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
      if ((url.endsWith('/me') || url.includes('/me?')) && init?.method === 'PATCH') {
        patches.push(JSON.parse(String(init.body)));
        return {
          ok: true,
          status: 200,
          json: async () => ({
            id: 'user-1',
            username: 'ayse_med',
            displayName: 'Ayşe Yılmaz',
            declaredRole: 'student',
            role: 'user',
            branch: 'anesthesia',
            classYear: null,
            status: 'active',
            totpEnabled: false,
            academicApproved: false,
            email: 'ayse@example.com',
            phone: null,
          }),
        };
      }
      return { ok: true, status: 200, json: async () => ({ notes: [], conflicts: [] }) };
    }) as unknown as typeof fetch;
    useAppStore.setState({
      authenticated: true,
      onboardingComplete: false,
      profile: { displayName: 'Ayşe Yılmaz', username: 'ayse_med' },
    });
    await render(<IndexScreen />);
    await fireEvent.press(await screen.findByText('Ön lisans'));
    await fireEvent.press(screen.getByText('Anestezi'));
    await fireEvent.press(screen.getByText('Uygula'));
    await waitFor(() => {
      expect(patches).toEqual([{ branch: 'anesthesia' }]);
    });
    expect(useAppStore.getState().onboardingComplete).toBe(true);
    expect(useAppStore.getState().profile?.branch).toBe('anesthesia');
  });

  it('bölüm kaydı başarısızsa seçim ekranında kalır', async () => {
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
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
      if ((url.endsWith('/me') || url.includes('/me?')) && init?.method === 'PATCH') {
        return { ok: false, status: 500, json: async () => ({ error: 'fail' }) };
      }
      return { ok: true, status: 200, json: async () => ({}) };
    }) as unknown as typeof fetch;
    useAppStore.setState({
      authenticated: true,
      onboardingComplete: false,
      profile: { displayName: 'Ayşe Yılmaz', username: 'ayse_med' },
    });
    await render(<IndexScreen />);
    await fireEvent.press(await screen.findByText('Lisans'));
    await fireEvent.press(screen.getByText('Hemşirelik'));
    await fireEvent.press(screen.getByText('Uygula'));
    await waitFor(() => {
      expect(screen.getByText('Liste veya içerik alınamadı. Bağlantıyı kontrol edip tekrar deneyin.')).toBeTruthy();
    });
    expect(useAppStore.getState().onboardingComplete).toBe(false);
    expect(screen.getByText('Bölümünü seç')).toBeTruthy();
  });

  it('girişli kullanıcı kayıtlı bölümle sayfa yenilense bölüm ekranı göstermez', async () => {
    let releaseMe: (() => void) | undefined;
    const meReady = new Promise<void>((resolve) => {
      releaseMe = resolve;
    });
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
      if (url.endsWith('/me') || url.includes('/me?')) {
        await meReady;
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
      return { ok: true, status: 200, json: async () => ({ notes: [], conflicts: [], items: [], nextCursor: null }) };
    }) as unknown as typeof fetch;
    useAppStore.setState({ authenticated: false, profile: null, onboardingComplete: false });
    await render(<IndexScreen />);
    expect(screen.getByText('Oturum kontrol ediliyor')).toBeTruthy();
    expect(screen.queryByText('Bölümünü seç')).toBeNull();
    releaseMe?.();
    await waitFor(() => {
      expect(screen.getByLabelText('Menüyü aç')).toBeTruthy();
    });
    expect(screen.queryByText('Bölümünü seç')).toBeNull();
    expect(useAppStore.getState().authenticated).toBe(true);
    expect(useAppStore.getState().profile?.branch).toBe('nursing');
  });

  it('ana kabukta menü, çipler ve Takip et vardır', async () => {
    useAppStore.setState({ onboardingComplete: true });
    await render(<IndexScreen />);
    expect(screen.getByLabelText('Menüyü aç')).toBeTruthy();
    expect(screen.getByText('MEDSIGHT')).toBeTruthy();
    expect(screen.queryByText('Hemşirelik')).toBeNull();
    expect(screen.getByText('Tümü')).toBeTruthy();
    expect(screen.getByLabelText('Vaka')).toBeTruthy();
    expect(screen.getByLabelText('Makale')).toBeTruthy();
    expect(screen.queryByLabelText('Takip')).toBeNull();
    expect(screen.queryByLabelText('Animasyon')).toBeNull();
    await waitFor(() => {
      expect(screen.getAllByText('Takip et').length).toBeGreaterThan(0);
    });
    expect(screen.queryByText('MEDSIGHT eğitim amaçlıdır; tanı veya tedavi koymaz.')).toBeNull();
    expect(screen.queryByText('Hikâyeler')).toBeNull();
    expect(screen.queryByText('Hikâye ekle')).toBeNull();
    expect(screen.queryByText('Kamera ile paylaş')).toBeNull();
    expect(screen.queryByText('Galeriden paylaş')).toBeNull();
    expect(screen.queryByText('İlk sürümde yalnızca görsel paylaşılır.')).toBeNull();
    expect(screen.queryByText('Nöbet hızlı erişim')).toBeNull();
    expect(screen.queryByText('İlan ver')).toBeNull();
    expect(screen.queryByText('Görünür ilan yok.')).toBeNull();
    expect(screen.queryByText('Moderasyon kuyruğu')).toBeNull();
  });

  it('çekmece faz maddeleri ile görsel grupları birlikte gösterir', async () => {
    useAppStore.setState({ onboardingComplete: true });
    await render(<IndexScreen />);
    await fireEvent.press(screen.getByLabelText('Menüyü aç'));
    expect(screen.getByText('ÖĞREN')).toBeTruthy();
    expect(screen.queryByText('Kataloglar')).toBeNull();
    expect(screen.getByText('Ders Notları')).toBeTruthy();
    expect(screen.getByText('PRATİK')).toBeTruthy();
    expect(screen.getByText('Vakalar')).toBeTruthy();
    expect(screen.getByText('Rehberler ve araçlar')).toBeTruthy();
    expect(screen.queryByText('Çalışan araçları')).toBeNull();
    expect(screen.getByText('Sigi hakkı bugün')).toBeTruthy();
    expect(screen.queryByText('Açık · Koyu')).toBeNull();
    expect(screen.queryByText('TR · EN')).toBeNull();
    await fireEvent.press(screen.getAllByLabelText('Menüyü kapat')[0]);
    expect(useAppStore.getState().drawerOpen).toBe(false);
  });

  it('geniş ekranda kenar çubuğunda Kataloglar yok, Rehberler ve araçlar durur', async () => {
    mockedDimensions.mockReturnValue({ width: 1280, height: 800, scale: 2, fontScale: 1 });
    useAppStore.setState({ onboardingComplete: true });
    await render(<IndexScreen />);
    expect(screen.queryByText('Kataloglar')).toBeNull();
    expect(screen.getByText('Ders Notları')).toBeTruthy();
    expect(screen.getByText('Vakalar')).toBeTruthy();
    expect(screen.getByText('Rehberler ve araçlar')).toBeTruthy();
    expect(screen.queryByText('Çalışan araçları')).toBeNull();
    expect(screen.getByText('Ana sayfa')).toBeTruthy();
    expect(screen.getByText('Keşfet')).toBeTruthy();
  });

  it('çekmece giriş yapan hesabın adını gösterir, yer tutucu kullanmaz', async () => {
    useAppStore.setState({ onboardingComplete: true });
    await render(<IndexScreen />);
    await fireEvent.press(screen.getByLabelText('Menüyü aç'));
    expect(screen.getByText('Ayşe Yılmaz')).toBeTruthy();
    expect(screen.getByText('@ayse_med')).toBeTruthy();
    expect(screen.queryByText('@ornek_kullanici')).toBeNull();
    expect(screen.queryByText('Hemşirelik · Akademik onaylı')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Menüyü kapat'));
  });

  it('çekmece akademik onayı yalnızca doğrulanmış hesapta gösterir', async () => {
    useAppStore.setState({
      onboardingComplete: true,
      profile: {
        displayName: 'Ayşe Yılmaz',
        username: 'ayse_med',
        branch: 'nursing',
        academicApproved: true,
      },
    });
    await render(<IndexScreen />);
    await fireEvent.press(screen.getByLabelText('Menüyü aç'));
    expect(screen.getByText('Hemşirelik · Akademik onaylı')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Menüyü kapat'));
  });

  it('bilinmeyen dil İngilizceye düşer', () => {
    expect(t('de', 'follow')).toBe('Follow');
  });

  it('dil değişince ekran metni değişir', async () => {
    useAppStore.setState({ onboardingComplete: true, authenticated: true });
    await render(<IndexScreen />);
    expect(screen.getByText('Tümü')).toBeTruthy();
    useAppStore.getState().setLocale('en');
    await waitFor(() => {
      expect(screen.getByLabelText('All')).toBeTruthy();
    });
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
    await waitFor(() => {
      useAppStore.setState({ connection: 'offline', statusBanner: 'offline' });
      expect(screen.getByText('Tümü')).toBeTruthy();
      expect(screen.queryByText('Sunucuya ulaşılamıyor. Kayıtlı notlar salt okunur açılır.')).toBeNull();
      expect(screen.queryByText('Tekrar Dene')).toBeNull();
    });
  });

  it('kasa, eşitleme ve oturum bantları sorun olunca durur', async () => {
    useAppStore.setState({ onboardingComplete: true });
    await render(<IndexScreen />);
    expect(screen.getByText('Tümü')).toBeTruthy();
    await waitFor(() => {
      expect(useAppStore.getState().connection).toBe('online');
    });
    await waitFor(() => {
      useAppStore.setState({ statusBanner: 'vault' });
      expect(screen.getByText('Not kasası açılamadı. Sunucu bağlantısı duruyor; fırsatlar kesilmez.')).toBeTruthy();
    });
    await waitFor(() => {
      useAppStore.setState({ statusBanner: 'sync' });
      expect(screen.getByText('Notlar eşitlenemedi. Sunucu bağlantısı duruyor.')).toBeTruthy();
    });
    await waitFor(() => {
      useAppStore.setState({ statusBanner: 'session' });
      expect(screen.getByText('Oturum doğrulanamadı. Yeniden giriş yapın.')).toBeTruthy();
    });
    expect(screen.getByText('Tekrar Dene')).toBeTruthy();
  });

  it('çevrimdışıyken Notlarım kendi ekranını açar', async () => {
    globalThis.fetch = jest.fn(async () => {
      throw new Error('offline');
    }) as unknown as typeof fetch;
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'myNotes', connection: 'offline' });
    await render(<IndexScreen />);
    expect(screen.getAllByText('Notlarım').length).toBeGreaterThan(0);
    expect(screen.getByText('Ekle')).toBeTruthy();
    expect(screen.queryByText('Sunucuya ulaşılamıyor. Kayıtlı notlar salt okunur açılır.')).toBeNull();
  });

  it('yönetici ana sayfada moderasyon kuyruğunu görür', async () => {
    useAppStore.setState({
      onboardingComplete: true,
      authenticated: true,
      profile: { displayName: 'Ayşe Yılmaz', username: 'ayse_med', branch: 'nursing', role: 'admin' },
    });
    await render(<IndexScreen />);
    expect(await screen.findByText('Moderasyon kuyruğu')).toBeTruthy();
    expect(screen.getByText('İnceleme bekleyen içerik yok.')).toBeTruthy();
  });

  it('boş içerik durumunu gösterir', async () => {
    useAppStore.setState({ onboardingComplete: true, feedChip: 'article', screenStatus: 'ready' });
    await render(<IndexScreen />);
    await waitFor(() => {
      expect(screen.getByText('Henüz içerik yok')).toBeTruthy();
    });
  });

  it('genel boş durumda kabuk yer tutucusu görünmez', async () => {
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'catalogs' });
    await render(<IndexScreen />);
    expect(await screen.findByText('Henüz içerik yok')).toBeTruthy();
    expect(screen.getByText('Bu bölümde henüz gösterilecek içerik yok.')).toBeTruthy();
    expect(screen.queryByText('Bu bölüm sonraki fazda dolacak. Kabuk ve durumlar hazır.')).toBeNull();
  });

  it('çekmece klavye ve kapat düğmesiyle kapanır', async () => {
    useAppStore.setState({ onboardingComplete: true });
    await render(<IndexScreen />);
    await fireEvent.press(screen.getByLabelText('Menüyü aç'));
    expect(screen.getByText('Ders Notları')).toBeTruthy();
    expect(screen.queryByText('Kataloglar')).toBeNull();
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
    expect(screen.getByText('Ücretsiz')).toBeTruthy();
    expect(screen.getByText('Pro ve kota')).toBeTruthy();
  });

  it('kota ekranı plan ve yükseltme yolunu gösterir', async () => {
    useAppStore.setState({
      onboardingComplete: true,
      authenticated: true,
      route: 'billing',
    });
    await render(<IndexScreen />);
    await waitFor(() => {
      expect(screen.getByText('Pro ve kota')).toBeTruthy();
    });
    expect(screen.getByText('Ücretsiz')).toBeTruthy();
    expect(screen.getByText('Pro satın al')).toBeTruthy();
    expect(screen.getByText('Satın almayı geri yükle')).toBeTruthy();
    expect(screen.getByText('MEDSIGHT eğitim amaçlıdır; tanı veya tedavi koymaz.')).toBeTruthy();
  });

  it('%200 yazıda kota ekranı taşmadan durur', async () => {
    mockedDimensions.mockReturnValue({ width: 390, height: 844, scale: 2, fontScale: 2 });
    useAppStore.setState({
      onboardingComplete: true,
      authenticated: true,
      route: 'billing',
    });
    await render(<IndexScreen />);
    await waitFor(() => {
      expect(screen.getByText('Pro satın al')).toBeTruthy();
    });
    expect(screen.getByText('Satın almayı geri yükle')).toBeTruthy();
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
    expect(screen.getByText('Ekle')).toBeTruthy();
    expect(screen.getByText('Sabitle')).toBeTruthy();
    expect(screen.getByText('Enter yeni satır ekler. Kaydetmek için Ekle’ye basın.')).toBeTruthy();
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

  it('2FA kurulumunda Base32 anahtar ve QR gösterir', async () => {
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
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
      return {
        ok: true,
        status: 200,
        json: async () => ({ sessions: [] }),
      };
    }) as unknown as typeof fetch;
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'settings' });
    await render(<IndexScreen />);
    await fireEvent.press(screen.getByText('2FA kur'));
    await waitFor(() => {
      expect(screen.getByText('Kurulum anahtarı: GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ')).toBeTruthy();
    });
    expect(screen.getByLabelText('2FA QR kodu')).toBeTruthy();
    expect(screen.queryByText(/^[0-9a-f]{40}$/)).toBeNull();
  });

  it('havuz ekranında mobilde yalnızca durum görünür', async () => {
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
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
          }),
        };
      }
      return { ok: true, status: 200, json: async () => ({}) };
    }) as unknown as typeof fetch;
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'pool' });
    await render(<IndexScreen />);
    await waitFor(() => {
      expect(screen.getByText('Havuz durumu')).toBeTruthy();
    });
    await waitFor(() => {
      expect(screen.getByText('Mobilde yalnızca öneri durumu görünür. Onay web panelindedir.')).toBeTruthy();
    });
    expect(screen.getByText('Karaciğer lobları')).toBeTruthy();
    expect(screen.getByText('İnceleme bekliyor')).toBeTruthy();
    expect(screen.queryByText('Onayla')).toBeNull();
    expect(screen.queryByText('Reddet')).toBeNull();
    expect(screen.queryByText('Gerekçe')).toBeNull();
    expect(screen.queryByText('Paylaşımdan havuza öner')).toBeNull();
    expect(screen.getByText('MEDSIGHT eğitim amaçlıdır; tanı veya tedavi koymaz.')).toBeTruthy();
  });

  it('web yönetici panelinde bekleyen kayıt, gerekçe ve denetim kaydı görünür', async () => {
    const originalOs = Platform.OS;
    Object.defineProperty(Platform, 'OS', { configurable: true, value: 'web' });
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/me') || url.includes('/me?')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            id: 'admin-1',
            username: 'ayse_med',
            displayName: 'Ayşe Yılmaz',
            declaredRole: 'student',
            role: 'admin',
            branch: 'nursing',
            classYear: null,
            status: 'active',
            totpEnabled: true,
            academicApproved: false,
            email: 'ayse@example.com',
            phone: null,
          }),
        };
      }
      if (url.includes('/sigi/pool/audit')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            schema_version: 1,
            events: [
              {
                schema_version: 1,
                id: 'aud-1',
                at: 1,
                actorPseudonym: 'abcd',
                action: 'pool.review',
                detail: 'cand-0:reddedildi:Kaynak yetersiz',
              },
            ],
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
      return { ok: true, status: 200, json: async () => ({}) };
    }) as unknown as typeof fetch;
    useAppStore.setState({
      onboardingComplete: true,
      authenticated: true,
      route: 'pool',
      profile: { displayName: 'Ayşe Yılmaz', username: 'ayse_med', branch: 'nursing', role: 'admin' },
    });
    await render(<IndexScreen />);
    await waitFor(() => {
      expect(screen.getByText('Havuz incelemesi')).toBeTruthy();
    });
    expect(screen.getByText('Karaciğer lobları')).toBeTruthy();
    expect(screen.getByLabelText('Gerekçe')).toBeTruthy();
    expect(screen.getByText('Onayla')).toBeTruthy();
    expect(screen.getByText('Reddet')).toBeTruthy();
    expect(screen.getByText('Denetim kaydı')).toBeTruthy();
    expect(screen.getByText('pool.review · cand-0:reddedildi:Kaynak yetersiz')).toBeTruthy();
    Object.defineProperty(Platform, 'OS', { configurable: true, value: originalOs });
  });

  it('havuz ekranında onaylı ve reddedildi durumları görünür', async () => {
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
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
      if (url.includes('/sigi/pool/')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            schema_version: 1,
            pending: 0,
            approved: 1,
            rejected: 1,
            records: [
              {
                schema_version: 1,
                id: 'cand-ok',
                title: 'Onaylı karaciğer',
                excerpt: 'Karaciğer sağ ve sol lobdan oluşur.',
                status: 'onayli',
                scope: 'genel',
                origin: 'chat',
                license: 'cc-by',
                sourceUrl: 'https://example.edu/liver',
                flagged: false,
                qualityFlags: [],
                updatedAt: 1,
              },
              {
                schema_version: 1,
                id: 'cand-no',
                title: 'Reddedilen böbrek',
                excerpt: 'Böbrek kanı süzer.',
                status: 'reddedildi',
                scope: 'genel',
                origin: 'share',
                license: 'cc-by',
                sourceUrl: 'https://example.edu/kidney',
                flagged: false,
                qualityFlags: [],
                reviewNote: 'Kaynak yetersiz',
                updatedAt: 1,
              },
            ],
          }),
        };
      }
      return { ok: true, status: 200, json: async () => ({}) };
    }) as unknown as typeof fetch;
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'pool' });
    await render(<IndexScreen />);
    await waitFor(() => {
      expect(screen.getByText('Onaylı karaciğer')).toBeTruthy();
    });
    expect(screen.getByText('Onaylı')).toBeTruthy();
    expect(screen.getByText('Reddedilen böbrek')).toBeTruthy();
    expect(screen.getByText('Reddedildi')).toBeTruthy();
    expect(screen.queryByText('Onayla')).toBeNull();
  });

  it('havuz ekranı boş durumda yer tutucu gösterir', async () => {
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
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
    expect(screen.getByText('Sunucuya ulaşılamıyor')).toBeTruthy();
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
    expect(screen.getByLabelText('Kişisel dosya yükle')).toBeTruthy();
    expect(screen.getByLabelText('Bilimsel kaynaklarda ara')).toBeTruthy();
    expect(screen.getByLabelText("Web'de ara · Pro")).toBeTruthy();
    expect(screen.queryByText('Yönetici modu açık')).toBeNull();
  });

  it('Sigi web araması onay ister ve etiketli yanıt gösterir', async () => {
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('/sigi/chat')) {
        const payload = JSON.parse(String(init?.body ?? '{}')) as { webSearchConfirmed?: boolean };
        if (!payload.webSearchConfirmed) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              schema_version: 1,
              kind: 'web_confirm',
              sections: [],
              educationWarning: 'Eğitim amaçlıdır; tanı veya tedavi değildir.',
              simulationStopped: false,
              quotaUsed: 0,
              quotaLimit: 20,
              cached: false,
              webConfirmRequired: true,
              searchNotice: 'Web araması ücretlidir. Devam etmek için onay gerekir.',
            }),
          };
        }
        return {
          ok: true,
          status: 200,
          json: async () => ({
            schema_version: 1,
            kind: 'answer',
            sections: [
              {
                badge: 'web',
                text: 'Kalp kan pompalar.',
                citations: [
                  {
                    schema_version: 1,
                    id: 'web-who',
                    title: 'WHO heart',
                    journal: 'WHO',
                    year: 2023,
                    license: 'cc-by',
                    poolLabel: "Web'den",
                    url: 'https://www.who.int/health-topics/cardiovascular-diseases',
                    trustTier: 'resmi_kurum',
                  },
                ],
              },
            ],
            educationWarning: 'Eğitim amaçlıdır; tanı veya tedavi değildir.',
            simulationStopped: false,
            quotaUsed: 1,
            quotaLimit: 20,
            cached: false,
          }),
        };
      }
      return { ok: true, status: 200, json: async () => ({ used: 0, limit: 20, contributions: [] }) };
    }) as unknown as typeof fetch;
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'sigi' });
    await render(<IndexScreen />);
    await fireEvent.changeText(screen.getByLabelText("Sigi'ye sor"), 'Kalbin odacıkları nelerdir?');
    await fireEvent.press(screen.getByLabelText("Web'de ara · Pro"));
    await waitFor(() => {
      expect(screen.getByLabelText('Web aramasını onayla')).toBeTruthy();
    });
    await fireEvent.press(screen.getByLabelText('Web aramasını onayla'));
    await waitFor(() => {
      expect(screen.getByText("Web'den")).toBeTruthy();
    });
    expect(screen.getByText(/WHO heart/)).toBeTruthy();
  });

  it('kişisel dosyada rıza olmadan havuza öneri gitmez', async () => {
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('/sigi/personal-files') && init?.method === 'POST') {
        return { ok: true, status: 200, json: async () => ({ id: 'file-1' }) };
      }
      if (url.includes('/sigi/contributions/mine')) {
        return { ok: true, status: 200, json: async () => ({ schema_version: 1, contributions: [] }) };
      }
      if (url.includes('/sigi/quota')) {
        return { ok: true, status: 200, json: async () => ({ used: 0, limit: 20 }) };
      }
      return { ok: true, status: 200, json: async () => ({}) };
    }) as unknown as typeof fetch;
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'sigi' });
    await render(<IndexScreen />);
    fireEvent.press(screen.getByLabelText('Kişisel dosya yükle'));
    await waitFor(() => {
      expect(screen.getByText('Ortak havuza öner')).toBeTruthy();
    });
    fireEvent.press(screen.getByLabelText('Ortak havuza öner'));
    await waitFor(() => {
      expect(screen.getByText('Paylaşım rızası')).toBeTruthy();
    });
    expect(screen.getAllByText('Bu dosyayı paylaşma hakkım var, ortak havuzda kullanılmasına izin veriyorum').length).toBeGreaterThan(0);
    fireEvent.press(screen.getByLabelText('Rıza ver ve öner'));
    await waitFor(() => {
      expect(screen.getByText('Rıza vermeden dosya karantinaya alınmaz.')).toBeTruthy();
    });
  });

  it('yönetici Sigi panelinde dosya yükleme ve teyit kartını görür', async () => {
    useAppStore.setState({
      onboardingComplete: true,
      authenticated: true,
      route: 'sigi',
      sigiAdminUpload: true,
      profile: { displayName: 'Ayşe Yılmaz', username: 'ayse_med', branch: 'nursing', role: 'admin' },
    });
    await render(<IndexScreen />);
    expect(screen.getByText('Yönetici modu açık')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Dosya yükle'));
    await waitFor(() => {
      expect(screen.getByText('Bunu ortak havuza ekle')).toBeTruthy();
    });
    fireEvent.press(screen.getByLabelText('Bunu ortak havuza ekle'));
    await waitFor(() => {
      expect(screen.getByText('Teyit tamamlandı')).toBeTruthy();
    });
    expect(screen.getByText('Ortak havuza eklendi · 3 bilgi parçası · durum: onaylı')).toBeTruthy();
  });

  it('%200 yazı boyutunda havuz durumu görünür kalır', async () => {
    mockedDimensions.mockReturnValue({ width: 390, height: 844, scale: 2, fontScale: 2 });
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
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
          }),
        };
      }
      return { ok: true, status: 200, json: async () => ({}) };
    }) as unknown as typeof fetch;
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'pool' });
    await render(<IndexScreen />);
    await waitFor(() => {
      expect(screen.getByText('Havuz durumu')).toBeTruthy();
    });
    expect(screen.getByText('İnceleme bekliyor')).toBeTruthy();
    expect(screen.queryByText('Onayla')).toBeNull();
    expect(screen.getByText('MEDSIGHT eğitim amaçlıdır; tanı veya tedavi koymaz.')).toBeTruthy();
  });

  it('yönetici Sigi panelinde kuru çalıştırma, konu ağacı ve sınama seti görünür', async () => {
    useAppStore.setState({
      onboardingComplete: true,
      authenticated: true,
      route: 'sigi',
      sigiAdminUpload: true,
      profile: { displayName: 'Ayşe Yılmaz', username: 'ayse_med', branch: 'nursing', role: 'admin' },
    });
    await render(<IndexScreen />);
    await fireEvent.press(screen.getByLabelText('Dosya yükle'));
    await waitFor(() => {
      expect(screen.getByText('Önce tahmini maliyeti göster')).toBeTruthy();
    });
    expect(screen.getByText('Kuru çalıştırmayı onayla ve başlat')).toBeTruthy();
    expect(screen.getByText('Konu ağacı')).toBeTruthy();
    expect(screen.getByText('Sınama setini çalıştır')).toBeTruthy();
  });

  it('yönetici olmayan kullanıcı toplu alım düğmelerini görmez', async () => {
    useAppStore.setState({
      onboardingComplete: true,
      authenticated: true,
      route: 'sigi',
      sigiAdminUpload: true,
      profile: { displayName: 'Ayşe Yılmaz', username: 'ayse_med', branch: 'nursing', role: 'user' },
    });
    await render(<IndexScreen />);
    await fireEvent.press(screen.getByLabelText('Dosya ekle'));
    await waitFor(() => {
      expect(screen.getAllByLabelText('Kaynak bağlantısı').length).toBeGreaterThan(1);
    });
    expect(screen.queryByText('Önce tahmini maliyeti göster')).toBeNull();
    expect(screen.queryByText('Konu ağacı')).toBeNull();
    expect(screen.queryByText('Sınama setini çalıştır')).toBeNull();
  });

  it('kuru çalıştırma olmadan toplu alım onaylanmaz', async () => {
    useAppStore.setState({
      onboardingComplete: true,
      authenticated: true,
      route: 'sigi',
      sigiAdminUpload: true,
      profile: { displayName: 'Ayşe Yılmaz', username: 'ayse_med', branch: 'nursing', role: 'admin' },
    });
    await render(<IndexScreen />);
    await fireEvent.press(screen.getByLabelText('Dosya yükle'));
    await waitFor(() => {
      expect(screen.getByText('Kuru çalıştırmayı onayla ve başlat')).toBeTruthy();
    });
    await fireEvent.press(screen.getByLabelText('Kuru çalıştırmayı onayla ve başlat'));
    await waitFor(() => {
      expect(screen.getByText('Toplu alım kuru çalıştırma ve onay olmadan başlamaz.')).toBeTruthy();
    });
  });

  it('konu ağacı yüklenemezse hata gösterir', async () => {
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/sigi/pool/topics')) {
        return { ok: false, status: 500, json: async () => ({ error: 'fail' }) };
      }
      return { ok: true, status: 200, json: async () => ({ used: 0, limit: 20, contributions: [] }) };
    }) as unknown as typeof fetch;
    useAppStore.setState({
      onboardingComplete: true,
      authenticated: true,
      route: 'sigi',
      sigiAdminUpload: true,
      profile: { displayName: 'Ayşe Yılmaz', username: 'ayse_med', branch: 'nursing', role: 'admin' },
    });
    await render(<IndexScreen />);
    await fireEvent.press(screen.getByLabelText('Dosya yükle'));
    await waitFor(() => {
      expect(screen.getByText('Konu ağacı')).toBeTruthy();
    });
    await fireEvent.press(screen.getByLabelText('Konu ağacı'));
    await waitFor(() => {
      expect(screen.getByText(t('tr', 'errorBody'))).toBeTruthy();
    });
  });

  it('Sigi yanıtında kaynak dili ve çeviri etiketi görünür', async () => {
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('/sigi/chat')) {
        const payload = JSON.parse(String(init?.body ?? '{}')) as { locale?: string };
        expect(payload.locale).toBe('tr');
        return {
          ok: true,
          status: 200,
          json: async () => ({
            schema_version: 1,
            kind: 'answer',
            sections: [
              {
                badge: 'sourced',
                text: 'Kalp dört odacıktan oluşur.',
                citations: [
                  {
                    schema_version: 1,
                    id: 'cite-en',
                    title: 'Heart chambers',
                    journal: 'OpenStax',
                    year: 2022,
                    license: 'cc-by',
                    poolLabel: 'ortak havuz',
                    language: 'en',
                    translationLabel: 'Çeviri özeti',
                  },
                ],
              },
            ],
            educationWarning: 'Eğitim amaçlıdır; tanı veya tedavi değildir.',
            simulationStopped: false,
            quotaUsed: 1,
            quotaLimit: 20,
            cached: false,
          }),
        };
      }
      return { ok: true, status: 200, json: async () => ({ used: 0, limit: 20, contributions: [] }) };
    }) as unknown as typeof fetch;
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'sigi' });
    await render(<IndexScreen />);
    await fireEvent.changeText(screen.getByLabelText("Sigi'ye sor"), 'Kalbin odacıkları nelerdir?');
    await fireEvent.press(screen.getByLabelText('Gönder'));
    await waitFor(() => {
      expect(screen.getByText(/Çeviri özeti/)).toBeTruthy();
    });
    expect(screen.getByText(/ · en · /)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Kaynak künyesi'));
    await waitFor(() => {
      expect(screen.getByText('Kaynak dili: en')).toBeTruthy();
    });
    expect(screen.getAllByText('Çeviri özeti').length).toBeGreaterThan(0);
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

  it('akış kartında eğitim notu, kamera paylaşımı ve şikâyet vardır', async () => {
    useAppStore.setState({ onboardingComplete: true });
    await render(<IndexScreen />);
    await waitFor(() => {
      expect(screen.getAllByText('Eğitim amaçlıdır; tanı veya tedavi değildir.').length).toBeGreaterThan(0);
    });
    expect(screen.queryByText('Kamera ile paylaş')).toBeNull();
    expect(screen.queryByText('Galeriden paylaş')).toBeNull();
    expect(screen.getAllByText('Şikâyet et').length).toBeGreaterThan(0);
    expect(screen.queryByText('Hikâyeler')).toBeNull();
    expect(screen.queryByText('İlan ver')).toBeNull();
  });

  it('ilan durumunda standart etiket ve güvenlik listesi görünür', async () => {
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/market/listings') || url.includes('/market/discounts') || url.includes('/cases/summary')) {
        return { ok: true, status: 200, json: async () => ({ listings: [], items: [], empty: true, photosEnabled: false }) };
      }
      return { ok: true, status: 200, json: async () => ({}) };
    }) as unknown as typeof fetch;
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'market' });
    await render(<IndexScreen />);
    await fireEvent.press(await screen.findByText('İlan ver'));
    expect(screen.getByText('Sıfır / hiç kullanılmamış')).toBeTruthy();
    expect(screen.getByText('Yeni gibi')).toBeTruthy();
    expect(screen.getByText('Az kullanılmış')).toBeTruthy();
    expect(screen.getByText('Yıpranmış / işaretlenmiş')).toBeTruthy();
    expect(screen.getByText('Kart veya IBAN paylaşmayın.')).toBeTruthy();
    expect(screen.getByText('Ön ödeme ve kapora risklidir.')).toBeTruthy();
    expect(screen.getByText('Yüz yüze teslimatta kampüs veya kamuya açık güvenli alan seçin.')).toBeTruthy();
  });

  it('şikâyet ve engelleme ekranları tek dokunuşla açılır', async () => {
    useAppStore.setState({ onboardingComplete: true, authenticated: true });
    await render(<IndexScreen />);
    await waitFor(() => {
      expect(screen.getAllByText('Şikâyet et').length).toBeGreaterThan(0);
    });
    await fireEvent.press(screen.getAllByText('Şikâyet et')[0]!);
    expect(screen.getByText('Şikâyet ekranı')).toBeTruthy();
    expect(screen.getAllByText('Spam / Dolandırıcılık').length).toBeGreaterThan(0);
    await fireEvent.press(screen.getAllByText('Engelle')[0]!);
    expect(screen.getByText('Engelleme ekranı')).toBeTruthy();
    expect(screen.getByLabelText('Engellemenin geri alınamayacağını onaylıyorum.')).toBeTruthy();
  });

  it('karanlık temada ve %200 yazıda ilan ve şikâyet ekranları görünür kalır', async () => {
    mockedDimensions.mockReturnValue({ width: 390, height: 844, scale: 2, fontScale: 2 });
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/market/listings') || url.includes('/market/discounts') || url.includes('/cases/summary')) {
        return { ok: true, status: 200, json: async () => ({ listings: [], items: [], empty: true, photosEnabled: false }) };
      }
      if (url.includes('/feed?') || url.endsWith('/feed')) {
        return { ok: true, status: 200, json: async () => demoFeed('all') };
      }
      if (url.includes('/feed/stories')) {
        return { ok: true, status: 200, json: async () => ({ schema_version: 1, stories: [] }) };
      }
      return { ok: true, status: 200, json: async () => ({}) };
    }) as unknown as typeof fetch;
    useAppStore.setState({ onboardingComplete: true, authenticated: true, themeOverride: 'dark', route: 'market' });
    const view = await render(<IndexScreen />);
    await fireEvent.press(await screen.findByText('İlan ver'));
    expect(screen.getByText('Sıfır / hiç kullanılmamış')).toBeTruthy();
    expect(screen.getByText('Kart veya IBAN paylaşmayın.')).toBeTruthy();
    useAppStore.setState({ route: 'home' });
    await view.rerender(<IndexScreen />);
    await waitFor(() => {
      expect(screen.getAllByText('Şikâyet et').length).toBeGreaterThan(0);
    });
    await fireEvent.press(screen.getAllByText('Şikâyet et')[0]!);
    expect(screen.getByText('Şikâyet ekranı')).toBeTruthy();
    expect(screen.getByText('Gönderi')).toBeTruthy();
    expect(screen.getByText('İlan')).toBeTruthy();
  });

  it('yüzde 200 yazıda akış çipleri görünür kalır', async () => {
    mockedDimensions.mockReturnValue({ width: 390, height: 844, scale: 2, fontScale: 2 });
    useAppStore.setState({ onboardingComplete: true });
    await render(<IndexScreen />);
    expect(screen.getByText('Tümü')).toBeTruthy();
    expect(screen.getByLabelText('Ana sayfa')).toBeTruthy();
  });
});

describe('Faz 11 ders notları', () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(async () => {
    await resetStore();
    mockedDimensions.mockReturnValue({ width: 390, height: 844, scale: 2, fontScale: 2 });
  });

  it('boş durumda yükleme ve eğitim uyarısını gösterir', async () => {
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/study/summaries')) {
        return { ok: true, status: 200, json: async () => ({ summaries: [] }) };
      }
      return { ok: true, status: 200, json: async () => ({}) };
    }) as unknown as typeof fetch;
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'lectureNotes' });
    await render(<IndexScreen />);
    expect(screen.getByText('Ders Notları')).toBeTruthy();
    expect(screen.getAllByText('PDF veya slayt yükle').length).toBeGreaterThan(0);
    expect(screen.getByText('Henüz slayt özeti yok. PDF veya slayt yükleyin.')).toBeTruthy();
    expect(screen.getByText('MEDSIGHT eğitim amaçlıdır; tanı veya tedavi koymaz.')).toBeTruthy();
  });

  it('kontrol kartı, kavram ve bugünkü hatırlatıcıyı gösterir', async () => {
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/study/summaries')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            summaries: [
              {
                schema_version: 1,
                id: 'sum-1',
                title: 'Kalp',
                pageCount: 2,
                examFocused: true,
                items: [{ kind: 'kritik', text: 'Kapakların yönü sınavda sorulur.', page: 1 }],
                cards: [{ id: 'card-1', format: 'soru_cevap', prompt: 'Kapakların yönü nedir?', answer: 'Tek yönlüdür.', page: 1 }],
                concepts: ['Kapak'],
                educationWarning: 'MEDSIGHT eğitim amaçlıdır; tanı veya tedavi koymaz.',
              },
            ],
          }),
        };
      }
      if (url.includes('/study/review-today')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            dueCount: 1,
            reminderEnabled: true,
            cards: [{ id: 'card-1', prompt: 'Kapakların yönü nedir?', answer: 'Tek yönlüdür.' }],
          }),
        };
      }
      if (url.includes('/study/term')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ found: true, explanation: 'Kapak, kanın tek yönde akmasını sağlayan yapıdır.' }),
        };
      }
      return { ok: true, status: 200, json: async () => ({ notes: [], conflicts: [] }) };
    }) as unknown as typeof fetch;
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'lectureNotes' });
    await render(<IndexScreen />);
    expect(await screen.findByText('Hızlı kontrol kartları (1)')).toBeTruthy();
    await fireEvent.press(screen.getByText('Cevabı göster'));
    expect(screen.getByText('Tek yönlüdür.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Kapak'));
    expect(await screen.findByText('Kapak, kanın tek yönde akmasını sağlayan yapıdır.')).toBeTruthy();
  });

  it('Notlarım bugünkü kart hatırlatıcısını kapatır', async () => {
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/study/review-today')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            dueCount: 1,
            reminderEnabled: true,
            cards: [{ id: 'card-1', prompt: 'Kapakların yönü nedir?', answer: 'Tek yönlüdür.' }],
          }),
        };
      }
      if (url.includes('/study/reminder')) {
        return { ok: true, status: 200, json: async () => ({ reminderEnabled: false }) };
      }
      return { ok: true, status: 200, json: async () => ({ notes: [], conflicts: [] }) };
    }) as unknown as typeof fetch;
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'myNotes' });
    await render(<IndexScreen />);
    expect(await screen.findByText('Bugün kart: 1')).toBeTruthy();
    await fireEvent.press(screen.getByText('Hatırlatıcıyı kapat'));
    await waitFor(() => {
      expect(screen.queryByText('Hatırlatıcıyı kapat')).toBeNull();
    });
  });

  it('3D sahne işaretlerinden test kartı üretir', async () => {
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/study/quiz')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            cards: [{ id: 'marker-1', prompt: '3D sahne nedir?', answer: 'Eğitim işaretidir.' }],
          }),
        };
      }
      if (url.includes('/study/summaries')) {
        return { ok: true, status: 200, json: async () => ({ summaries: [] }) };
      }
      return { ok: true, status: 200, json: async () => ({ notes: [], conflicts: [] }) };
    }) as unknown as typeof fetch;
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'lesson3d' });
    await render(<IndexScreen />);
    expect(screen.queryByText('MEDSIGHT eğitim amaçlıdır; tanı veya tedavi koymaz.')).toBeNull();
    expect(screen.queryByText('Doğrulanmış model')).toBeNull();
    expect(screen.queryByText('Parmağınla sürükle: döndür · Çimdik: yakınlaştır · Dokun: not ekle')).toBeNull();
    expect(screen.queryByText('WebGL yok veya cihaz zayıf. 2D yedek görünüm açık.')).toBeNull();
    expect(screen.getByLabelText('Kalp kası görünür')).toBeTruthy();
    expect(screen.getByText('Soru üret')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Bilgi'));
    expect(await screen.findByText('Doğrulanmış model')).toBeTruthy();
    expect(screen.getByText('MEDSIGHT eğitim amaçlıdır; tanı veya tedavi koymaz.')).toBeTruthy();
    expect(screen.getByText('MEDSIGHT eğitim şeması · CC0-1.0')).toBeTruthy();
    await fireEvent.press(screen.getByText('Kapat'));
    await fireEvent.press(screen.getByText('Soru üret'));
    expect(await screen.findByText('Kartlar Notlarım’da hazır.')).toBeTruthy();
  });

  it('eşleşen model yoksa 3D açılmaz', async () => {
    useAppStore.setState({
      onboardingComplete: true,
      authenticated: true,
      route: 'lesson3d',
      anatomySceneId: null,
      anatomyQuery: 'karaciğer',
    });
    await render(<IndexScreen />);
    expect(screen.getByText('Eşleşen doğrulanmış model yok. 3D açılmadı.')).toBeTruthy();
    expect(screen.queryByText('MEDSIGHT eğitim amaçlıdır; tanı veya tedavi koymaz.')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Bilgi'));
    expect(await screen.findByText('MEDSIGHT eğitim amaçlıdır; tanı veya tedavi koymaz.')).toBeTruthy();
  });

  it('sahne yokken boş durum gösterir', async () => {
    useAppStore.setState({
      onboardingComplete: true,
      authenticated: true,
      route: 'lesson3d',
      anatomySceneId: null,
      anatomyQuery: '',
    });
    await render(<IndexScreen />);
    expect(screen.getByText('Açık sahne yok. Doğrulanmış bir model seçin.')).toBeTruthy();
    expect(screen.getByLabelText('Bilgi')).toBeTruthy();
  });

  it('yaklaşık görselleştirmeyi anatomik referans gibi sunmaz', async () => {
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'lesson3d' });
    await render(<IndexScreen />);
    expect(screen.queryByText('Yaklaşık görselleştirme')).toBeNull();
    expect(screen.queryByText('Bu sonuç anatomik referans değildir.')).toBeNull();
    expect(screen.getByText('Tahta fotoğrafı çek')).toBeTruthy();
    expect(screen.getByText('Görsel seç')).toBeTruthy();
    expect(screen.getByText('PDF veya slayt seç')).toBeTruthy();
    expect(screen.getByText('Henüz yaklaşık sahne yok. Tahta fotoğrafı çekerek başlayın.')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Bilgi'));
    expect(await screen.findByText('Yaklaşık görselleştirme')).toBeTruthy();
    expect(screen.getByText('Bu sonuç anatomik referans değildir.')).toBeTruthy();
    expect(
      screen.getByText('Tahta fotoğrafı, görsel veya slayt sayfasından kabartma sahne üretilir. Sonuç anatomik referans değildir.'),
    ).toBeTruthy();
  });

  it('webde WebGL yoksa 2D yedek görünüm açılır', async () => {
    const originalOs = Platform.OS;
    Object.defineProperty(Platform, 'OS', { configurable: true, value: 'web' });
    try {
      useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'lesson3d' });
      await render(<IndexScreen />);
      expect(screen.getByText('WebGL yok veya cihaz zayıf. 2D yedek görünüm açık.')).toBeTruthy();
    } finally {
      Object.defineProperty(Platform, 'OS', { configurable: true, value: originalOs });
    }
  });

  it('iğne düğmeleri kalp düğmesinin içinde durmaz', async () => {
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'lesson3d' });
    await render(<IndexScreen />);
    const pin = await screen.findByLabelText('1 Sol ventrikül');
    let node = pin.parent;
    while (node) {
      expect(node.props.accessibilityRole).not.toBe('button');
      node = node.parent;
    }
    expect(screen.getByTestId('anatomy-heart-stage')).toBeTruthy();
  });
});

describe('Faz 16 vaka', () => {
  beforeEach(async () => {
    await resetStore();
    mockedDimensions.mockReturnValue({ width: 390, height: 844, scale: 2, fontScale: 2 });
  });

  it('vaka listesi, boş özet ve eğitim uyarısını gösterir', async () => {
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/cases') || url.includes('/cases?')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            items: [{ id: 'case-nursing-chest', title: 'Göğüs ağrısı ile başvuru', summary: 'Kurgusal yetişkin', branch: 'nursing', version: 1 }],
          }),
        };
      }
      if (url.includes('/cases/resume')) {
        return { ok: true, status: 200, json: async () => ({ session: null }) };
      }
      if (url.includes('/cases/summary')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            empty: true,
            solvedCount: 0,
            averageStars: null,
            averageAccuracy: null,
            topTopics: [],
            repeatedNotes: [],
            repeatedCards: [],
          }),
        };
      }
      return { ok: true, status: 200, json: async () => ({}) };
    }) as unknown as typeof fetch;
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'cases' });
    await render(<IndexScreen />);
    expect(await screen.findByText('Göğüs ağrısı ile başvuru')).toBeTruthy();
    expect(screen.getByText('Bugün henüz vaka, not veya kart çalışması yok.')).toBeTruthy();
    expect(screen.getByText('MEDSIGHT eğitim amaçlıdır; tanı veya tedavi koymaz.')).toBeTruthy();
  });

  it('yarıda kalan vakayı sürdürme düğmesini gösterir', async () => {
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/cases') || url.includes('/cases?')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            items: [{ id: 'case-nursing-chest', title: 'Göğüs ağrısı ile başvuru', summary: 'Kurgusal yetişkin', branch: 'nursing', version: 1 }],
          }),
        };
      }
      if (url.includes('/cases/resume')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ session: { id: 'sess-1', caseId: 'case-nursing-chest' } }),
        };
      }
      if (url.includes('/cases/summary')) {
        return { ok: true, status: 200, json: async () => ({ empty: true, solvedCount: 0, topTopics: [], repeatedNotes: [], repeatedCards: [] }) };
      }
      return { ok: true, status: 200, json: async () => ({}) };
    }) as unknown as typeof fetch;
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'cases' });
    await render(<IndexScreen />);
    expect(await screen.findByText('Yarıda kalan vakaya devam et')).toBeTruthy();
  });
});

describe('Faz 17 çalışan araçları', () => {
  beforeEach(async () => {
    cleanup();
    await resetStore();
    mockedDimensions.mockReturnValue({ width: 390, height: 844, scale: 2, fontScale: 1 });
  });

  afterEach(() => {
    cleanup();
  });

  function staffFetch() {
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/staff/guides')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            items: [
              {
                id: 'guide-isolation-old',
                title: 'İzolasyon önlemleri (eski sürüm)',
                institution: 'MEDSIGHT Eğitim Kurulu',
                version: '1.0',
                publishedAt: '2023-01-10',
                expired: true,
                warning: 'Bu rehberin süresi geçmiş. Güncel sürümü kontrol edin.',
                body: 'Arşiv',
              },
            ],
          }),
        };
      }
      if (url.includes('/staff/handover')) {
        return { ok: true, status: 200, json: async () => ({ items: [] }) };
      }
      if (url.includes('/staff/colleagues')) {
        return { ok: true, status: 200, json: async () => ({ items: [] }) };
      }
      if (url.includes('/staff/agenda')) {
        return { ok: true, status: 200, json: async () => ({ items: [] }) };
      }
      if (url.includes('/staff/culture')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            items: [
              {
                id: 'culture-marmara-unsupported',
                region: 'marmara',
                kind: 'deyim',
                phrase: 'Keyfim yok',
                meaning: 'Genel kırgınlık anlatımı olabilir; doğrulayın',
                pronunciation: 'key-fim yok',
                lang: 'und',
              },
            ],
          }),
        };
      }
      return { ok: true, status: 200, json: async () => ({}) };
    }) as unknown as typeof fetch;
  }

  it('süresi geçmiş rehber uyarısını gösterir', async () => {
    staffFetch();
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'staffTools', staffTool: 'guides' });
    await render(<IndexScreen />);
    expect(await screen.findByText('İzolasyon önlemleri (eski sürüm)', {}, { timeout: 8000 })).toBeTruthy();
    expect(screen.getByText('Rehberler ve araçlar')).toBeTruthy();
    expect(screen.queryByText('Çalışan araçları')).toBeNull();
    expect(screen.getByText('Pazar panosu')).toBeTruthy();
    expect(screen.getByText('Rehberler')).toBeTruthy();
    expect(screen.getByText('Vardiya devri')).toBeTruthy();
    expect(screen.getByText('Meslektaş')).toBeTruthy();
    expect(screen.getByText('Gündem')).toBeTruthy();
    expect(screen.getByText('Kültürel rehber')).toBeTruthy();
    expect(screen.getByText(/Süresi geçmiş rehber/)).toBeTruthy();
    expect(screen.getByText('MEDSIGHT eğitim amaçlıdır; tanı veya tedavi koymaz.')).toBeTruthy();
  });

  it('devir notunda kimlik engelini gösterir', async () => {
    staffFetch();
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('/staff/handover') && init?.method === 'POST') {
        return { ok: false, status: 422, json: async () => ({ error: 'Devir notunda hasta kimliği olamaz.', categories: ['name'] }) };
      }
      if (url.includes('/staff/guides')) {
        return { ok: true, status: 200, json: async () => ({ items: [] }) };
      }
      if (url.includes('/staff/')) {
        return { ok: true, status: 200, json: async () => ({ items: [] }) };
      }
      return { ok: true, status: 200, json: async () => ({}) };
    }) as unknown as typeof fetch;
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'staffTools', staffTool: 'handover' });
    await render(<IndexScreen />);
    await fireEvent.changeText(await screen.findByLabelText('Yapılacak iş', {}, { timeout: 8000 }), 'Hasta adı Ayşe');
    await fireEvent.press(screen.getByText('Madde ekle'));
    expect(await screen.findByText('Devir notunda hasta kimliği olamaz.')).toBeTruthy();
  });

  it('desteklenmeyen dilde yazılı telaffuza döner', async () => {
    staffFetch();
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'staffTools', staffTool: 'culture' });
    await render(<IndexScreen />);
    expect(await screen.findByText('Kültürel rehber')).toBeTruthy();
    await fireEvent.press(await screen.findByLabelText('Marmara'));
    expect(await screen.findByText('Keyfim yok')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Telaffuz için cihaz sesine izin ver'));
    await waitFor(() => {
      expect(screen.getByLabelText('Telaffuz için cihaz sesine izin ver').props.accessibilityState).toEqual(
        expect.objectContaining({ checked: true }),
      );
    });
    await fireEvent.press(screen.getByLabelText('Telaffuz et'));
    expect(await screen.findByText(/Bu dilde ses yok/)).toBeTruthy();
    expect(screen.getAllByText(/key-fim yok/).length).toBeGreaterThan(0);
  });
});

describe('Faz 18 haber ve fırsat', () => {
  beforeEach(async () => {
    cleanup();
    await resetStore();
    mockedDimensions.mockReturnValue({ width: 390, height: 844, scale: 2, fontScale: 1 });
  });

  afterEach(() => {
    cleanup();
  });

  function radarFetch() {
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/news')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            items: [
              {
                id: 'news-tr-hygiene',
                title: 'El hijyeni hatırlatması güncellendi',
                sourceName: 'MEDSIGHT Eğitim Kaynağı',
                sourceUrl: 'https://example.edu/news/hand-hygiene',
                publishedLabel: '20 Ara 2026 11:00',
                verified: true,
                sponsored: false,
                labeledSponsored: false,
                lang: 'tr',
                translationSummary: false,
              },
              {
                id: 'news-sponsored',
                title: 'Kampüs eğitim fuarı duyurusu',
                sourceName: 'MEDSIGHT Duyuru',
                sourceUrl: 'https://example.edu/news/campus-fair',
                publishedLabel: '15 Ara 2026 13:00',
                verified: true,
                sponsored: true,
                labeledSponsored: true,
                lang: 'tr',
                translationSummary: false,
              },
            ],
            nextCursor: null,
            sources: ['MEDSIGHT Eğitim Kaynağı', 'MEDSIGHT Duyuru'],
          }),
        };
      }
      if (url.includes('/opportunities/') && url.includes('/calendar')) {
        return { ok: false, status: 422, json: async () => ({ error: 'Son başvuru tarihi geçmiş.' }) };
      }
      if (url.includes('/opportunity-scan/published')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            items: [
              {
                schema_version: 1,
                id: 'scan-hackathon',
                fingerprint: 'fp-hackathon',
                channel: 'opportunity',
                kind: 'hackathon',
                title: 'Dijital sağlık hackathon',
                summary: 'Başvuru formu ve son tarih vardır.',
                sourceName: 'TÜBİTAK',
                sourceUrl: 'https://www.tubitak.gov.tr/hackathon-saglik',
                officialUrl: 'https://www.tubitak.gov.tr/hackathon-saglik',
                sourceUrls: ['https://www.tubitak.gov.tr/hackathon-saglik'],
                country: 'TR',
                online: true,
                feeStatus: 'free',
                deadlineAt: '2027-04-01T20:59:00.000Z',
                publishedAt: '2026-12-19T08:00:00.000Z',
                branch: 'nursing',
                department: 'student',
                lang: 'tr',
                sponsored: false,
                labeledSponsored: false,
                contentHash: 'hash-hackathon',
                status: 'approved',
                reasons: [],
                expired: false,
              },
            ],
            nextCursor: null,
          }),
        };
      }
      if (url.includes('/scholarship-providers')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            items: [
              {
                schema_version: 1,
                id: 'sample-provider-campus',
                name: 'Örnek Kampüs Burs Masası',
                summary: 'Bu kart örnek veridir. Gerçek bir kurumu temsil etmez.',
                conditions: 'Başvuru koşulları kurumun örnek sayfasında yazar. Uygulama başvuru almaz.',
                officialUrl: 'https://example.edu/sample/campus-scholarship',
                verified: true,
                sponsored: false,
                labeledSponsored: false,
                sample: true,
                lastVerifiedAt: '2026-12-20T09:00:00.000Z',
              },
              {
                schema_version: 1,
                id: 'sample-provider-unverified',
                name: 'Örnek Doğrulanmamış Masa',
                summary: 'Doğrulanmadığı için görünmemeli.',
                conditions: 'Koşul yok.',
                officialUrl: 'https://example.edu/sample/unverified',
                verified: false,
                sponsored: false,
                labeledSponsored: false,
                sample: true,
                lastVerifiedAt: '2026-12-01T09:00:00.000Z',
              },
            ],
          }),
        };
      }
      if (url.includes('/opportunities')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            items: [
              {
                id: 'opp-burs-abroad',
                title: 'Hemşirelik yaz bursu',
                institution: 'Örnek Üniversite',
                country: 'DE',
                kind: 'burs',
                scope: 'yurt_disi',
                sourceUrl: 'https://example.edu/opp/nursing-grant',
                verified: true,
                sponsored: false,
                labeledSponsored: false,
                deadlineLabel: '1 Mar 2027 22:00',
                expired: false,
              },
              {
                id: 'opp-expired',
                title: 'Kapanmış başvuru bursu',
                institution: 'Örnek Kurum',
                country: 'TR',
                kind: 'burs',
                scope: 'yurt_ici',
                sourceUrl: 'https://example.edu/opp/closed-grant',
                verified: true,
                sponsored: false,
                labeledSponsored: false,
                deadlineLabel: '1 Kas 2026 23:59',
                expired: true,
              },
            ],
            nextCursor: null,
          }),
        };
      }
      return { ok: true, status: 200, json: async () => ({}) };
    }) as unknown as typeof fetch;
  }

  it('haberlerde doğrulama ve sponsor etiketini gösterir', async () => {
    radarFetch();
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'news' });
    await render(<IndexScreen />);
    expect(await screen.findByText('El hijyeni hatırlatması güncellendi')).toBeTruthy();
    expect(screen.getByText('Kaynak doğrulandı')).toBeTruthy();
    expect(screen.getByText('Sponsorlu')).toBeTruthy();
    expect(screen.getByText('MEDSIGHT eğitim amaçlıdır; tanı veya tedavi koymaz.')).toBeTruthy();
    expect(screen.getByLabelText('Tümü')).toBeTruthy();
    expect(screen.getByLabelText('Yurt içi')).toBeTruthy();
    expect(screen.getByLabelText('Yurt dışı')).toBeTruthy();
    expect(screen.getByLabelText('Bölümüm')).toBeTruthy();
  });

  it('fırsatlarımda tür filtresi olmadan tüm kartları gösterir', async () => {
    radarFetch();
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'opportunities' });
    await render(<IndexScreen />);
    expect(await screen.findByText('Hemşirelik yaz bursu')).toBeTruthy();
    expect(screen.getAllByText('Burs').length).toBeGreaterThan(0);
    expect(screen.queryByLabelText('Bölümüm')).toBeNull();
    expect(screen.getByText('Son başvuru tarihi geçmiş.')).toBeTruthy();
  });

  it('fırsat kartında tür, çevrimiçi, tarih, ücret, son başvuru ve örnek etiketi görünür', async () => {
    radarFetch();
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'opportunities' });
    await render(<IndexScreen />);
    expect(await screen.findByText('Dijital sağlık hackathon')).toBeTruthy();
    expect(screen.getByText('Hackathon')).toBeTruthy();
    expect(screen.getByText(/Çevrimiçi/)).toBeTruthy();
    expect(screen.getByText(/Tarih:/)).toBeTruthy();
    expect(screen.getByText(/Ücret: Ücretsiz/)).toBeTruthy();
    expect(screen.getAllByText(/Son başvuru:/).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Örnek').length).toBeGreaterThan(0);
    expect(screen.queryByLabelText('Bölümüm')).toBeNull();
  });

  it('yönetici aday ekranında neden, onay ve red görünür', async () => {
    const originalOs = Platform.OS;
    Object.defineProperty(Platform, 'OS', { configurable: true, value: 'web' });
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/me') || url.includes('/me?')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            id: 'admin-1',
            email: 'admin@example.com',
            phone: null,
            username: 'admin_med',
            displayName: 'Yönetici',
            declaredRole: 'student',
            role: 'admin',
            branch: 'nursing',
            classYear: null,
            status: 'active',
            totpEnabled: true,
            academicApproved: false,
            adultConfirmed: true,
          }),
        };
      }
      if (url.includes('/admin/opportunity-scan/candidates')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            items: [
              {
                schema_version: 1,
                id: 'scan-pending',
                fingerprint: 'fp-pending',
                channel: 'opportunity',
                kind: 'konferans',
                title: 'Hızlı kabul kongresi',
                summary: 'Guaranteed acceptance',
                sourceName: 'Unknown Congress Ltd',
                sourceUrl: 'https://fast-congress.example/call',
                officialUrl: 'https://fast-congress.example/call',
                sourceUrls: ['https://fast-congress.example/call'],
                country: 'US',
                online: true,
                feeStatus: 'paid',
                deadlineAt: '2027-06-01T00:00:00.000Z',
                publishedAt: '2026-12-16T08:00:00.000Z',
                branch: 'medicine',
                department: 'student',
                lang: 'en',
                sponsored: false,
                labeledSponsored: false,
                contentHash: 'hash-pending',
                status: 'needs_review',
                reasons: ['predatory'],
                expired: false,
              },
            ],
          }),
        };
      }
      return { ok: true, status: 200, json: async () => ({}) };
    }) as unknown as typeof fetch;
    useAppStore.setState({
      onboardingComplete: true,
      authenticated: true,
      route: 'scanReview',
      profile: { displayName: 'Yönetici', username: 'admin_med', branch: 'nursing', role: 'admin' },
    });
    await render(<IndexScreen />);
    expect(await screen.findByText('Hızlı kabul kongresi')).toBeTruthy();
    expect(screen.getByText('Bekleyen: 1')).toBeTruthy();
    expect(screen.getByText('Bekliyor')).toBeTruthy();
    expect(screen.getByText('Konferans')).toBeTruthy();
    expect(screen.getByText('Unknown Congress Ltd')).toBeTruthy();
    expect(screen.getByText(/Ücret: Ücretli/)).toBeTruthy();
    expect(screen.getByText('Şüpheli kongre')).toBeTruthy();
    expect(screen.getByLabelText('Onayla')).toBeTruthy();
    expect(screen.getByLabelText('Reddet')).toBeTruthy();
    expect(screen.queryByText('Bu bölüm sonraki fazda dolacak. Kabuk ve durumlar hazır.')).toBeNull();
    Object.defineProperty(Platform, 'OS', { configurable: true, value: originalOs });
  });

  it('onay kutusu kartın içinde açılır, aday listeden kalkar', async () => {
    const originalOs = Platform.OS;
    Object.defineProperty(Platform, 'OS', { configurable: true, value: 'web' });
    mockedDimensions.mockReturnValue({ width: 320, height: 844, scale: 2, fontScale: 1 });
    let pending = true;
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/me') || url.includes('/me?')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            id: 'admin-1',
            email: 'admin@example.com',
            phone: null,
            username: 'admin_med',
            displayName: 'Yönetici',
            declaredRole: 'student',
            role: 'admin',
            branch: 'nursing',
            classYear: null,
            status: 'active',
            totpEnabled: true,
            academicApproved: false,
          }),
        };
      }
      if (url.includes('/admin/opportunity-scan/candidates/') && url.includes('/review') && init?.method === 'POST') {
        pending = false;
        return { ok: true, status: 200, json: async () => ({ id: 'scan-hackathon', status: 'approved' }) };
      }
      if (url.includes('/admin/opportunity-scan/candidates')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            items: pending
              ? [
                  {
                    schema_version: 1,
                    id: 'scan-hackathon',
                    fingerprint: 'fp-hackathon',
                    channel: 'opportunity',
                    kind: 'hackathon',
                    title: 'Dijital sağlık hackathon',
                    summary: 'Başvuru formu ve son tarih vardır.',
                    sourceName: 'TÜBİTAK',
                    sourceUrl: 'https://www.tubitak.gov.tr/hackathon-saglik',
                    officialUrl: 'https://www.tubitak.gov.tr/hackathon-saglik',
                    sourceUrls: ['https://www.tubitak.gov.tr/hackathon-saglik'],
                    country: 'TR',
                    online: true,
                    feeStatus: 'free',
                    deadlineAt: '2027-04-01T20:59:00.000Z',
                    publishedAt: '2026-12-19T08:00:00.000Z',
                    branch: 'nursing',
                    department: 'student',
                    lang: 'tr',
                    sponsored: false,
                    labeledSponsored: false,
                    contentHash: 'hash-hackathon',
                    status: 'verified_pending',
                    reasons: [],
                    expired: false,
                  },
                ]
              : [],
          }),
        };
      }
      return { ok: true, status: 200, json: async () => ({}) };
    }) as unknown as typeof fetch;
    useAppStore.setState({
      onboardingComplete: true,
      authenticated: true,
      route: 'scanReview',
      profile: { displayName: 'Yönetici', username: 'admin_med', branch: 'nursing', role: 'admin' },
    });
    await render(<IndexScreen />);
    expect(await screen.findByText('Dijital sağlık hackathon')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Onayla'));
    expect(screen.getByText('Bu aday yayınlansın mı?')).toBeTruthy();
    await fireEvent.press(screen.getAllByLabelText('Onayla')[1] ?? screen.getByLabelText('Onayla'));
    await waitFor(() => {
      expect(screen.getByText('Aday onaylandı.')).toBeTruthy();
    });
    expect(screen.queryByText('Dijital sağlık hackathon')).toBeNull();
    expect(screen.getByText('Bekleyen aday yok.')).toBeTruthy();
    expect(screen.queryByText('Henüz içerik yok')).toBeNull();
    Object.defineProperty(Platform, 'OS', { configurable: true, value: originalOs });
  });

  it('engelli adayda onay düğmesi yoktur, kısa neden görünür', async () => {
    const originalOs = Platform.OS;
    Object.defineProperty(Platform, 'OS', { configurable: true, value: 'web' });
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/me') || url.includes('/me?')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            id: 'admin-1',
            username: 'admin_med',
            displayName: 'Yönetici',
            declaredRole: 'student',
            role: 'admin',
            branch: 'nursing',
            classYear: null,
            status: 'active',
            totpEnabled: true,
            academicApproved: false,
            email: 'admin@example.com',
            phone: null,
          }),
        };
      }
      if (url.includes('/admin/opportunity-scan/candidates')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            items: [
              {
                schema_version: 1,
                id: 'scan-paid',
                fingerprint: 'fp-paid',
                channel: 'opportunity',
                kind: 'staj',
                title: 'Ücretli staj ilanı',
                summary: 'Kayıt için ödeme yapmanız gerekir.',
                sourceName: 'Belirsiz Ajans',
                sourceUrl: 'https://paid-intern.example/apply',
                officialUrl: 'https://paid-intern.example/apply',
                sourceUrls: ['https://paid-intern.example/apply'],
                country: 'TR',
                online: false,
                feeStatus: 'paid',
                deadlineAt: '2027-02-01T00:00:00.000Z',
                publishedAt: '2026-12-16T08:00:00.000Z',
                branch: 'nursing',
                department: 'student',
                lang: 'tr',
                sponsored: false,
                labeledSponsored: false,
                contentHash: 'hash-paid',
                status: 'blocked',
                reasons: ['Para isteniyor'],
                expired: false,
              },
            ],
          }),
        };
      }
      return { ok: true, status: 200, json: async () => ({}) };
    }) as unknown as typeof fetch;
    useAppStore.setState({
      onboardingComplete: true,
      authenticated: true,
      route: 'scanReview',
      profile: { displayName: 'Yönetici', username: 'admin_med', branch: 'nursing', role: 'admin' },
    });
    await render(<IndexScreen />);
    expect(await screen.findByText('Ücretli staj ilanı')).toBeTruthy();
    expect(screen.getByText('Engelli')).toBeTruthy();
    expect(screen.getByText('Ücret istiyor')).toBeTruthy();
    expect(screen.queryByLabelText('Onayla')).toBeNull();
    expect(screen.getByLabelText('Reddet')).toBeTruthy();
    Object.defineProperty(Platform, 'OS', { configurable: true, value: originalOs });
  });

  it('bekleyen aday yokken yalnızca kendi boş metnini gösterir', async () => {
    const originalOs = Platform.OS;
    Object.defineProperty(Platform, 'OS', { configurable: true, value: 'web' });
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/me') || url.includes('/me?')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            id: 'admin-1',
            username: 'admin_med',
            displayName: 'Yönetici',
            declaredRole: 'student',
            role: 'admin',
            branch: 'nursing',
            classYear: null,
            status: 'active',
            totpEnabled: true,
            academicApproved: false,
            email: 'admin@example.com',
            phone: null,
          }),
        };
      }
      if (url.includes('/admin/opportunity-scan/candidates')) {
        return { ok: true, status: 200, json: async () => ({ items: [] }) };
      }
      return { ok: true, status: 200, json: async () => ({}) };
    }) as unknown as typeof fetch;
    useAppStore.setState({
      onboardingComplete: true,
      authenticated: true,
      route: 'scanReview',
      profile: { displayName: 'Yönetici', username: 'admin_med', branch: 'nursing', role: 'admin' },
    });
    await render(<IndexScreen />);
    expect(await screen.findByText('Bekleyen aday yok.')).toBeTruthy();
    expect(screen.getByText('Taramayı çalıştır')).toBeTruthy();
    expect(screen.getByText('Bekleyen: 0')).toBeTruthy();
    expect(screen.queryByText('Henüz içerik yok')).toBeNull();
    expect(screen.queryByText('Bu bölüm sonraki fazda dolacak. Kabuk ve durumlar hazır.')).toBeNull();
    Object.defineProperty(Platform, 'OS', { configurable: true, value: originalOs });
  });

  it('fırsatlarımda örnek burs veren kartını uyarı ve doğrulama tarihiyle gösterir', async () => {
    radarFetch();
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'opportunities' });
    await render(<IndexScreen />);
    expect(await screen.findByText('Burs verenler')).toBeTruthy();
    expect(screen.getByText('Örnek Kampüs Burs Masası')).toBeTruthy();
    expect(screen.getAllByText('Örnek').length).toBeGreaterThan(0);
    expect(screen.getByText('Bilgi amaçlıdır, resmî siteden doğrula')).toBeTruthy();
    expect(screen.getByText(/Son doğrulama:/)).toBeTruthy();
    expect(screen.getByLabelText('Resmî sayfayı aç')).toBeTruthy();
    expect(screen.queryByText('Örnek Doğrulanmamış Masa')).toBeNull();
    expect(screen.queryByText('Bağış yap')).toBeNull();
    expect(screen.queryByText('Ödeme yap')).toBeNull();
    expect(screen.queryByLabelText('Öğrenci belgesi yükle')).toBeNull();
  });

  it('burs verenler yüklenemezse tekrar dene gösterir', async () => {
    radarFetch();
    const original = globalThis.fetch;
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).includes('/scholarship-providers')) {
        return { ok: false, status: 500, json: async () => ({ error: 'fail' }) };
      }
      return original(input, init);
    }) as unknown as typeof fetch;
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'opportunities' });
    await render(<IndexScreen />);
    expect(await screen.findByText('Hemşirelik yaz bursu')).toBeTruthy();
    expect(await screen.findByText('İçerik yüklenemedi')).toBeTruthy();
    expect(screen.getByLabelText('Tekrar dene')).toBeTruthy();
  });

  it('bildirim izni reddedilince haber listesi durur', async () => {
    radarFetch();
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'news' });
    await render(<IndexScreen />);
    await fireEvent.press(await screen.findByLabelText('Bildirim iznini reddet'));
    expect(await screen.findByText('İzin verilmedi; uygulama çalışmaya devam eder.')).toBeTruthy();
    expect(screen.getByText('El hijyeni hatırlatması güncellendi')).toBeTruthy();
  });

  it('haber ve fırsat bildirim anahtarları ayarlarda ayrı durur', async () => {
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/radar/prefs')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            schema_version: 1,
            newsEnabled: true,
            opportunityEnabled: true,
            notifyPermission: 'denied',
            calendarPermission: 'unknown',
            quietHours: false,
          }),
        };
      }
      if (url.includes('/radar/notifications')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            schema_version: 1,
            mock: true,
            items: [
              {
                id: 'n1',
                itemId: 'news-tr-hygiene',
                channel: 'news',
                route: 'news',
                title: 'El hijyeni hatırlatması güncellendi',
              },
              {
                id: 'n2',
                itemId: 'opp-staj-home',
                channel: 'opportunity',
                route: 'opportunities',
                title: 'Klinik gözlem stajı',
              },
            ],
          }),
        };
      }
      if (url.endsWith('/me') || url.includes('/me?')) {
        return { ok: false, status: 401, json: async () => ({ error: 'Oturum yok' }) };
      }
      return { ok: true, status: 200, json: async () => ({ sessions: [] }) };
    }) as unknown as typeof fetch;
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'settings' });
    await render(<IndexScreen />);
    expect(await screen.findByText('Bildirimler')).toBeTruthy();
    expect(screen.getByText(/Haber bildirimleri/)).toBeTruthy();
    expect(screen.getByText(/Fırsat bildirimleri/)).toBeTruthy();
    expect(screen.getByText('Bildirim izni kapalı')).toBeTruthy();
    expect(screen.getByText('Haberler')).toBeTruthy();
    expect(screen.getByText('Fırsatlar')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Haberi aç'));
    expect(useAppStore.getState().route).toBe('news');
    expect(useAppStore.getState().radarFocusItemId).toBe('news-tr-hygiene');
  });

  it('fırsat bildirimine basınca Fırsatlarım ekranına gider', async () => {
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/radar/prefs')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            schema_version: 1,
            newsEnabled: true,
            opportunityEnabled: true,
            notifyPermission: 'granted',
            calendarPermission: 'unknown',
          }),
        };
      }
      if (url.includes('/radar/notifications')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            items: [
              {
                id: 'n2',
                itemId: 'opp-staj-home',
                channel: 'opportunity',
                route: 'opportunities',
                title: 'Klinik gözlem stajı',
              },
            ],
          }),
        };
      }
      if (url.includes('/opportunities')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            items: [
              {
                id: 'opp-staj-home',
                title: 'Klinik gözlem stajı',
                institution: 'Örnek Hastane',
                country: 'TR',
                kind: 'staj',
                scope: 'yurt_ici',
                sourceUrl: 'https://example.edu/opp/clinic-intern',
                verified: true,
                sponsored: false,
                labeledSponsored: false,
                deadlineLabel: '15 Şub 2027 23:59',
                expired: false,
              },
            ],
            nextCursor: null,
          }),
        };
      }
      return { ok: true, status: 200, json: async () => ({ sessions: [] }) };
    }) as unknown as typeof fetch;
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'settings' });
    await render(<IndexScreen />);
    await fireEvent.press(await screen.findByLabelText('Fırsatı aç'));
    expect(useAppStore.getState().route).toBe('opportunities');
    expect(useAppStore.getState().radarFocusItemId).toBe('opp-staj-home');
    expect(await screen.findByText('Klinik gözlem stajı')).toBeTruthy();
  });

  it('%200 yazıda haber başlığı görünür kalır', async () => {
    mockedDimensions.mockReturnValue({ width: 390, height: 844, scale: 2, fontScale: 2 });
    radarFetch();
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'news' });
    await render(<IndexScreen />);
    expect(await screen.findByText('El hijyeni hatırlatması güncellendi')).toBeTruthy();
  });
});

describe('Faz 19 pazar yeri', () => {
  beforeEach(async () => {
    cleanup();
    await resetStore();
    mockedDimensions.mockReturnValue({ width: 390, height: 844, scale: 2, fontScale: 1 });
  });

  afterEach(() => {
    cleanup();
  });

  function marketFetch() {
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/market/listings')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            listings: [
              {
                id: 'listing-market-01',
                category: 'book',
                title: 'Fizyoloji ders kitabı',
                text: 'Az kullanılmış eğitim kitabı',
                condition: 'lightly_used',
                defectNote: 'Kapakta küçük çizik',
                free: false,
                priceTry: 150,
                photos: [],
                author: { id: 'seller-01', displayName: 'Mert Kaya' },
              },
            ],
          }),
        };
      }
      if (url.includes('/market/discounts')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            items: [
              {
                id: 'disc-atlas-01',
                title: 'Anatomi atlası',
                priceTry: 450,
                discountPercent: 15,
                url: 'https://kitap.medsight.local/atlas',
              },
            ],
          }),
        };
      }
      if (url.includes('/cases/summary')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            empty: false,
            solvedCount: 2,
            averageStars: 4,
            averageAccuracy: 80,
            topTopics: ['kalp'],
            repeatedNotes: ['Kalp notu'],
            repeatedCards: ['Kapakçıklar'],
          }),
        };
      }
      return { ok: true, status: 200, json: async () => ({}) };
    }) as unknown as typeof fetch;
  }

  it('pazar yerinde ilan, durum etiketi ve güvenlik listesi görünür', async () => {
    marketFetch();
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'market' });
    await render(<IndexScreen />);
    expect(await screen.findByText('İkinci el pazar yeri')).toBeTruthy();
    expect(screen.getByText('Fizyoloji ders kitabı')).toBeTruthy();
    expect(screen.getByText(formatLocaleCurrency(150, 'tr'))).toBeTruthy();
    expect(screen.getByText('Günlük çalışma özeti')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Fizyoloji ders kitabı İlan ayrıntısı'));
    expect(screen.getByText('İlan ayrıntısı')).toBeTruthy();
    await fireEvent.press(screen.getByText('İlan ver'));
    expect(screen.getByLabelText('Fiyat (TL)')).toBeTruthy();
    expect(screen.getByLabelText('Ücretsiz / bağış')).toBeTruthy();
    expect(screen.queryByText('Galeriden seç')).toBeNull();
    expect(screen.queryByText('Kamerayla çek')).toBeNull();
    expect(screen.getByText('Sıfır / hiç kullanılmamış')).toBeTruthy();
    expect(screen.getByText('Kart veya IBAN paylaşmayın.')).toBeTruthy();
    expect(screen.getByText('Ön ödeme ve kapora risklidir.')).toBeTruthy();
    expect(screen.getByText('Yüz yüze teslimatta kampüs veya kamuya açık güvenli alan seçin.')).toBeTruthy();
  });

  it('dış mağaza bağlantısında uyarı ister', async () => {
    marketFetch();
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'market' });
    await render(<IndexScreen />);
    await fireEvent.press(await screen.findByLabelText('Anatomi atlası Mağazayı aç'));
    expect(screen.getByText('Dış mağaza bağlantısı açılacak. Kart veya IBAN paylaşmayın; ön ödeme yapmayın.')).toBeTruthy();
  });

  it('rehberler ve araçlardan pazar panosuna geçilir', async () => {
    marketFetch();
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'staffTools' });
    await render(<IndexScreen />);
    await fireEvent.press(await screen.findByText('Pazar panosu'));
    expect(useAppStore.getState().route).toBe('market');
  });

  it('%200 yazıda pazar başlığı görünür kalır', async () => {
    mockedDimensions.mockReturnValue({ width: 390, height: 844, scale: 2, fontScale: 2 });
    marketFetch();
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'market', themeOverride: 'dark' });
    await render(<IndexScreen />);
    expect(await screen.findByText('İkinci el pazar yeri')).toBeTruthy();
  });
});

describe('Faz 19 ilan fotoğraf izni', () => {
  const listingPhoto = {
    filename: 'ilan.jpg',
    mime: 'image/jpeg' as const,
    contentBase64: 'abc',
    width: 120,
    height: 90,
  };

  beforeEach(async () => {
    cleanup();
    await resetStore();
    mockedDimensions.mockReturnValue({ width: 390, height: 844, scale: 2, fontScale: 1 });
    mockedPickGallery.mockReset();
    mockedPickCamera.mockReset();
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/market/listings') || url.includes('/market/discounts') || url.includes('/cases/summary')) {
        return { ok: true, status: 200, json: async () => ({ listings: [], items: [], empty: true, photosEnabled: true }) };
      }
      return { ok: true, status: 200, json: async () => ({}) };
    }) as unknown as typeof fetch;
  });

  afterEach(() => {
    cleanup();
  });

  async function openCompose() {
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'market' });
    await render(<IndexScreen />);
    await fireEvent.press(await screen.findByText('İlan ver'));
  }

  it('izin verilince seçilen fotoğraf ilana eklenir', async () => {
    mockedPickGallery.mockResolvedValue({ status: 'picked', photo: listingPhoto, access: 'granted' });
    await openCompose();
    await fireEvent.press(screen.getByText('Galeriden seç'));
    expect(screen.getByText('Yalnızca seçtiğin fotoğraf ilana eklenir, galerin okunmaz.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Devam et'));
    expect(await screen.findByText(/Fotoğraf eklendi/)).toBeTruthy();
  });

  it('izin reddedilince nazik mesaj ve fotoğrafsız ilan seçeneği durur', async () => {
    mockedPickGallery.mockResolvedValue({ status: 'denied', source: 'gallery' });
    await openCompose();
    await fireEvent.press(screen.getByText('Galeriden seç'));
    await fireEvent.press(screen.getByText('Devam et'));
    expect(await screen.findByText('Fotoğraf eklenemedi. İstersen ayarlardan izin verebilir veya fotoğrafsız ilan verebilirsin.')).toBeTruthy();
    expect(screen.getByText('Ayarlara git')).toBeTruthy();
    await fireEvent.press(screen.getByText('Fotoğrafsız ilan ver'));
    expect(screen.queryByText('Fotoğraf eklenemedi. İstersen ayarlardan izin verebilir veya fotoğrafsız ilan verebilirsin.')).toBeNull();
    expect(screen.getByText('İlanı yayınla')).toBeTruthy();
  });

  it('sınırlı erişimde seçilen fotoğraf kullanılır', async () => {
    mockedPickGallery.mockResolvedValue({ status: 'picked', photo: listingPhoto, access: 'limited' });
    await openCompose();
    await fireEvent.press(screen.getByText('Galeriden seç'));
    await fireEvent.press(screen.getByText('Devam et'));
    expect(await screen.findByText(/Yalnızca seçtiğin fotoğraflar kullanılır/)).toBeTruthy();
  });

  it('kamera için önce açıklama gösterilir', async () => {
    mockedPickCamera.mockResolvedValue({ status: 'denied', source: 'camera' });
    await openCompose();
    await fireEvent.press(screen.getByText('Kamerayla çek'));
    expect(screen.getByText('Kamera yalnızca bu ilan fotoğrafı için açılır.')).toBeTruthy();
    expect(mockedPickCamera).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByText('Devam et'));
    expect(await screen.findByText('Ayarlara git')).toBeTruthy();
  });
});

describe('Faz 21 yayın', () => {
  beforeEach(async () => {
    cleanup();
    await resetStore();
    mockedDimensions.mockReturnValue({ width: 390, height: 844, scale: 2, fontScale: 1 });
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/sigi/articles')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            schema_version: 1,
            items: [
              {
                schema_version: 1,
                id: 'src-heart-chambers',
                title: 'Kalp odacıkları eğitim notu',
                journal: 'MEDSIGHT izinli katalog',
                year: 2019,
                language: 'tr',
                license: 'cc-by',
                excerpt: 'Kalp dört odacıktan oluşur.',
                url: 'https://example.edu/medsight/heart-chambers',
                inPool: true,
                translationSummary: false,
              },
            ],
          }),
        };
      }
      return { ok: true, status: 200, json: async () => ({}) };
    }) as unknown as typeof fetch;
  });

  afterEach(() => {
    cleanup();
  });

  it('makaleler ekranı kaynaklı kart ve özet düğmesini gösterir', async () => {
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'articles' });
    await render(<IndexScreen />);
    expect(await screen.findByText('Kalp odacıkları eğitim notu')).toBeTruthy();
    expect(screen.getByText('Havuzda')).toBeTruthy();
    expect(screen.getByText('Özetle')).toBeTruthy();
    expect(screen.getByText('Notlarıma ekle')).toBeTruthy();
    expect(screen.getByLabelText('Makale, konu veya yazar ara')).toBeTruthy();
  });

  it('girişte tek ana düğme vardır ve hesap varlığı ele verilmez', async () => {
    useAppStore.setState({ onboardingComplete: true, authenticated: false, profile: null });
    globalThis.fetch = jest.fn(async () => ({
      ok: false,
      status: 401,
      json: async () => ({ error: 'Giriş bilgileri doğrulanamadı' }),
    })) as unknown as typeof fetch;
    await render(<IndexScreen />);
    expect(await screen.findByRole('button', { name: 'Giriş yap' })).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Giriş yap' })).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Kayıt ol' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Telefon' })).toBeTruthy();
    expect(screen.getByLabelText('Dil seç')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Dil seç'));
    expect(screen.getByText('English')).toBeTruthy();
    expect(screen.getByText('Español · Yakında')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Giriş yap' }));
    expect(await screen.findByText('E-posta veya parola hatalı')).toBeTruthy();
    expect(screen.queryByText(/hesap bulunamadı/i)).toBeNull();
    expect(screen.queryByText(/kullanıcı yok/i)).toBeNull();
  });

  it('ayarlar bölümleri görünür, seçim kalıcıdır, çekmecede dil ve tema düğmesi yoktur', async () => {
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'settings' });
    await render(<IndexScreen />);
    expect(await screen.findByText('Görünüm')).toBeTruthy();
    expect(screen.getByText('Dil')).toBeTruthy();
    expect(screen.getByText('Bildirimler')).toBeTruthy();
    expect(screen.getByText('Gizlilik')).toBeTruthy();
    expect(screen.getByText('Hesap ve güvenlik')).toBeTruthy();
    expect(screen.getAllByText('Pro ve kota').length).toBeGreaterThan(0);
    expect(screen.getByText('Hakkında')).toBeTruthy();
    expect(screen.getAllByText('MEDSIGHT eğitim amaçlıdır; tanı veya tedavi koymaz.').length).toBeGreaterThan(0);
    await fireEvent.press(screen.getByText('Karanlık tema'));
    expect(useAppStore.getState().themePreference).toBe('dark');
    expect(screen.getByText('Español · Yakında')).toBeTruthy();
    await fireEvent.press(screen.getAllByText('English')[0]);
    expect(useAppStore.getState().locale).toBe('en');
    const stored = await AsyncStorage.getItem('medsight.preferences.v1');
    expect(stored).toContain('"themePreference":"dark"');
    expect(stored).toContain('"locale":"en"');
  });

  it('%200 yazı ve 320 px genişlikte ayarlar başlıkları durur', async () => {
    mockedDimensions.mockReturnValue({ width: 320, height: 640, scale: 2, fontScale: 2 });
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'settings', fontScale: 2 });
    await render(<IndexScreen />);
    expect(await screen.findByText('Görünüm')).toBeTruthy();
    expect(screen.getByText('Sistemi izle')).toBeTruthy();
    expect(screen.getByText('Hesap ve güvenlik')).toBeTruthy();
  });

  it('yasal metinler hukukçu onayı bekler', async () => {
    await writeLegalAccepted(false);
    useAppStore.setState({ onboardingComplete: true, authenticated: true });
    await render(<IndexScreen />);
    expect(await screen.findByText('Yasal metinler')).toBeTruthy();
    expect(screen.getByText(/hukukçu onayını bekliyor/)).toBeTruthy();
    expect(screen.getByText('Aydınlatma metni')).toBeTruthy();
    expect(screen.getByText('Açık rıza')).toBeTruthy();
    expect(screen.getByText('Kullanım koşulları')).toBeTruthy();
  });

  it('oturum varken sunucu onayı yasal ekranı atlar', async () => {
    await writeLegalAccepted(false);
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'home' });
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/legal') && !url.includes('/legal/consent')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            schema_version: 1,
            lawyerApproved: false,
            accepted: true,
            documents: { privacy: 'p', consent: 'c', terms: 't' },
          }),
        };
      }
      return { ok: true, status: 200, json: async () => ({ notes: [], conflicts: [] }) };
    }) as unknown as typeof fetch;
    await render(<IndexScreen />);
    expect(await screen.findByLabelText('Menüyü aç')).toBeTruthy();
    expect(screen.queryByText('Yasal metinler')).toBeNull();
  });

  it('geri düğmesi bir önceki ekrana döner', async () => {
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'home', routeStack: [] });
    await render(<IndexScreen />);
    await fireEvent.press(await screen.findByLabelText('Menüyü aç'));
    await fireEvent.press(await screen.findByText('Ayarlar'));
    expect(await screen.findByText('Görünüm')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Geri'));
    expect(useAppStore.getState().route).toBe('home');
  });

  it('ana sayfada Geri yoktur', async () => {
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'home', routeStack: [] });
    await render(<IndexScreen />);
    expect(screen.queryByLabelText('Geri')).toBeNull();
  });

  it.each([
    'discover',
    'sigi',
    'myNotes',
    'profile',
    'settings',
    'pool',
    'billing',
    'legal',
    'scanReview',
    'messages',
    'dmReview',
    'plantCell',
    'catalogs',
    'lectureNotes',
    'lesson3d',
    'articles',
    'cases',
    'staffTools',
    'opportunities',
    'market',
    'news',
  ] as const)('%s ekranında ortak Geri vardır', async (route) => {
    if (route === 'market') {
      globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('/market/listings') || url.includes('/market/discounts') || url.includes('/cases/summary')) {
          return { ok: true, status: 200, json: async () => ({ listings: [], items: [], empty: true, photosEnabled: false }) };
        }
        return { ok: true, status: 200, json: async () => ({}) };
      }) as unknown as typeof fetch;
    }
    useAppStore.setState({
      onboardingComplete: true,
      authenticated: true,
      route,
      routeStack: ['home'],
      detailBack: null,
    });
    await render(<IndexScreen />);
    expect(await screen.findByLabelText('Geri')).toBeTruthy();
  });

  it('not yükleme detayında Geri yüklemeyi kapatır', async () => {
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'myNotes', routeStack: ['home'] });
    await render(<IndexScreen />);
    await fireEvent.press(screen.getByText('Dosya yükle'));
    expect(screen.getByText('Galeriden seç')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Geri'));
    expect(screen.queryByText('Galeriden seç')).toBeNull();
    expect(useAppStore.getState().route).toBe('myNotes');
    expect(screen.getByText('Dosya yükle')).toBeTruthy();
  });

  it('ilan ver açıkken Geri formu kapatır', async () => {
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/market/listings') || url.includes('/market/discounts') || url.includes('/cases/summary')) {
        return { ok: true, status: 200, json: async () => ({ listings: [], items: [], empty: true, photosEnabled: false }) };
      }
      return { ok: true, status: 200, json: async () => ({}) };
    }) as unknown as typeof fetch;
    useAppStore.setState({ onboardingComplete: true, authenticated: true, route: 'market', routeStack: ['home'] });
    await render(<IndexScreen />);
    await fireEvent.press(await screen.findByText('İlan ver'));
    expect(screen.getByText('Sıfır / hiç kullanılmamış')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Geri'));
    expect(screen.queryByText('Sıfır / hiç kullanılmamış')).toBeNull();
    expect(useAppStore.getState().route).toBe('market');
  });
});
