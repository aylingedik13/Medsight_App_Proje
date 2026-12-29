import { encodeModelNote, plantCellModel, type ModelNote } from '@medsight/shared';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { useWindowDimensions } from 'react-native';

import IndexScreen from '../app/index';
import { writeLegalAccepted } from '../auth/legal-consent';
import { useAppStore } from '../state/app-store';
import { clearLastDevError, getLastDevStep } from '../state/dev-error';
import { getNotesVault, wipeNotesVault } from '../vault/runtime';

jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  default: () => 'light',
}));

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  default: jest.fn(() => ({ width: 390, height: 844, scale: 2, fontScale: 1 })),
}));

jest.mock('../i18n/detect-device-locale', () => ({
  detectDeviceLocale: jest.fn(() => 'tr'),
}));

const mockedDimensions = useWindowDimensions as unknown as jest.Mock;

function flattenStyle(style: unknown): Record<string, unknown> {
  if (typeof style === 'function') {
    return flattenStyle((style as (state: { pressed: boolean }) => unknown)({ pressed: false }));
  }
  if (Array.isArray(style)) {
    return Object.assign({}, ...style.map((item) => flattenStyle(item)));
  }
  if (style && typeof style === 'object') {
    return style as Record<string, unknown>;
  }
  return {};
}

function sampleNote(overrides: Partial<ModelNote> = {}): ModelNote {
  return {
    schema_version: 1,
    kind: 'model-sketch',
    modelId: plantCellModel.id,
    modelName: plantCellModel.name,
    title: 'Çekirdek notu',
    text: 'Nükleus',
    image: 'data:image/jpeg;base64,aaa',
    strokes: [],
    createdAt: 10,
    updatedAt: 10,
    ...overrides,
  };
}

async function openPlantCell(extra: Record<string, unknown> = {}) {
  useAppStore.setState({
    locale: 'tr',
    onboardingComplete: true,
    authenticated: true,
    route: 'plantCell',
    plantCellNoteId: null,
    connection: 'online',
    themePreference: 'light',
    themeOverride: 'light',
    fontScale: 1,
    profile: { displayName: 'Ayşe Yılmaz', username: 'ayse_med', branch: 'nursing' },
    ...extra,
  });
  await writeLegalAccepted(true);
  await render(<IndexScreen />);
  if ((extra.route ?? 'plantCell') === 'plantCell') {
    await screen.findByText('Bitki Hücresi, Organellere Göre Renk Kodlaması');
  }
}

describe('Faz 23 bitki hücresi', () => {
  beforeEach(async () => {
    globalThis.__MEDSIGHT_PLANT_CELL_FAIL = false;
    globalThis.__MEDSIGHT_PLANT_CELL_HOLD = false;
    globalThis.__MEDSIGHT_PLANT_CELL_CAPTURE_FAIL = false;
    mockedDimensions.mockReturnValue({ width: 390, height: 844, scale: 2, fontScale: 1 });
    clearLastDevError();
    await wipeNotesVault();
    globalThis.fetch = jest.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ notes: [], conflicts: [] }),
    })) as unknown as typeof fetch;
  });

  afterEach(() => {
    cleanup();
  });

  it('atıf, kaynak ve lisansı gösterir', async () => {
    await openPlantCell();
    expect(screen.getByText('Bitki Hücresi, Organellere Göre Renk Kodlaması')).toBeTruthy();
    expect(
      screen.queryByText(
        'Plant Cell, Color Coded by Organelle, Julian Neagu (VisionVix), CC BY 4.0, NIH 3D 3DPX-024218. Boyut için küçültülmüştür.',
      ),
    ).toBeNull();
    expect(screen.queryByText('Kaynak: NIH 3D · Lisans: CC BY 4.0')).toBeNull();
    expect(screen.queryByText('MEDSIGHT eğitim amaçlıdır; tanı veya tedavi koymaz.')).toBeNull();
    expect(screen.queryByText('Sürükleyerek döndürün, tekerlek veya iki parmakla yakınlaştırın.')).toBeNull();
    expect(await screen.findByText('Sıfırla')).toBeTruthy();
    expect(screen.getByText('Not al')).toBeTruthy();
    expect(screen.getByLabelText('Geri')).toBeTruthy();
    expect(await screen.findByText('Bu modelin notları (0/50)')).toBeTruthy();
    expect(screen.getByLabelText('Başlığa göre ara')).toBeTruthy();
    expect(screen.getByLabelText('Bilgi')).toBeTruthy();
    expect(screen.queryByText('Web’de çevrimdışı destek sınırlıdır; internet kesilince taslak bu oturumda korunur.')).toBeNull();
    expect(screen.queryByText('Aynı not iki yerde değişirse en son değiştirilen geçerlidir.')).toBeNull();
  });

  it('bilgi panelinde açıklama, eğitim uyarısı ve kaynak durur', async () => {
    await openPlantCell();
    await fireEvent.press(screen.getByLabelText('Bilgi'));
    expect(
      await screen.findByText(
        'Plant Cell, Color Coded by Organelle, Julian Neagu (VisionVix), CC BY 4.0, NIH 3D 3DPX-024218. Boyut için küçültülmüştür.',
      ),
    ).toBeTruthy();
    expect(screen.getByText('Kaynak')).toBeTruthy();
    expect(screen.getByText('Kaynak: NIH 3D · Lisans: CC BY 4.0')).toBeTruthy();
    expect(screen.getByText('MEDSIGHT eğitim amaçlıdır; tanı veya tedavi koymaz.')).toBeTruthy();
    expect(screen.getByText('Sürükleyerek döndürün, tekerlek veya iki parmakla yakınlaştırın.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Kapat'));
    await waitFor(() => {
      expect(
        screen.queryByText(
          'Plant Cell, Color Coded by Organelle, Julian Neagu (VisionVix), CC BY 4.0, NIH 3D 3DPX-024218. Boyut için küçültülmüştür.',
        ),
      ).toBeNull();
    });
  });

  it('bilgi düğmesi en az 44 piksel dokunma alanındadır', async () => {
    await openPlantCell();
    const info = screen.getByLabelText('Bilgi');
    expect(info.props.style.minWidth).toBeGreaterThanOrEqual(44);
    expect(info.props.style.minHeight).toBeGreaterThanOrEqual(44);
  });

  it('tuval hazır değilken Not al pasiftir', async () => {
    globalThis.__MEDSIGHT_PLANT_CELL_HOLD = true;
    await openPlantCell();
    const button = await screen.findByLabelText('Not al');
    expect(button.props.accessibilityState.disabled).toBe(true);
    await fireEvent.press(button);
    expect(screen.queryByText('Kalem')).toBeNull();
  });

  it('görüntü alınamazsa kırmızı kutu yerine mesaj gösterir', async () => {
    globalThis.__MEDSIGHT_PLANT_CELL_CAPTURE_FAIL = true;
    await openPlantCell();
    const button = await screen.findByLabelText('Not al');
    await waitFor(() => {
      expect(button.props.accessibilityState.disabled).toBe(false);
    });
    await fireEvent.press(button);
    expect(await screen.findByText('Görüntü alınamadı, tekrar dene')).toBeTruthy();
    expect(screen.queryByText('Kalem')).toBeNull();
    expect(getLastDevStep()).toBe('capture_start');
  });

  it('Not al adımlarını kaydeder ve editörü ekranın önüne açar', async () => {
    await openPlantCell();
    await fireEvent.press(await screen.findByText('Not al'));
    expect(await screen.findByText('Kalem')).toBeTruthy();
    expect(screen.getByText('Silgi')).toBeTruthy();
    expect(screen.getByText('Koyu')).toBeTruthy();
    expect(screen.getByText(/Kalınlık/)).toBeTruthy();
    expect(screen.getByText('Geri al')).toBeTruthy();
    expect(screen.getByText('İleri al')).toBeTruthy();
    expect(screen.getByText('Temizle')).toBeTruthy();
    expect(screen.getByLabelText('Yazı notu')).toBeTruthy();
    expect(screen.getByText('Notu kaydet')).toBeTruthy();
    expect(getLastDevStep()).toBe('editor_open');
  });

  it('not alırken canlı sahne kalkar ve yalnızca editör kalır', async () => {
    await openPlantCell();
    const stage = await screen.findByLabelText('bitki-hucresi-sahne zoom 1.00 donus 0.00 0.00');
    expect(stage.props.style.width / stage.props.style.height).toBeCloseTo(4 / 3);
    expect(screen.queryByText('Kalem')).toBeNull();
    await fireEvent.press(screen.getByText('Not al'));
    expect(await screen.findByText('Kalem')).toBeTruthy();
    expect(screen.queryByLabelText('bitki-hucresi-sahne zoom 1.00 donus 0.00 0.00')).toBeNull();
    expect(screen.queryByLabelText('plant-cell-stage')).toBeNull();
    const surface = flattenStyle(screen.getByLabelText('bitki-hucresi-cizim').props.style);
    expect(surface.width).toBe(stage.props.style.width);
    expect(surface.height).toBe(stage.props.style.height);
    expect(screen.getByText('Yakınlaştır (+)')).toBeTruthy();
    expect(screen.getByText('Uzaklaştır (−)')).toBeTruthy();
    expect(screen.getByText('Sığdır')).toBeTruthy();
    expect(screen.getByLabelText('Yazı notu').props.multiline).toBe(true);
    expect(screen.getByLabelText('Yazı notu').props.style.minHeight).toBeGreaterThanOrEqual(96);
    expect(screen.getByText('Notu kaydet')).toBeTruthy();
    expect(screen.getByText('Görüntüyü kaydet')).toBeTruthy();
  });

  it('çizim yüzeyi görüntü boyutunda kalır ve taşmayı keser', async () => {
    await openPlantCell();
    await fireEvent.press(await screen.findByText('Not al'));
    const surface = flattenStyle((await screen.findByLabelText('bitki-hucresi-cizim')).props.style);
    expect(surface.overflow).toBe('hidden');
    expect(Number(surface.width)).toBeGreaterThan(0);
    expect(Number(surface.height)).toBeGreaterThan(0);
    expect(Number(surface.width) / Number(surface.height)).toBeCloseTo(4 / 3);
    expect(surface.maxWidth).toBe('100%');
  });

  it('editör yakınlaştırması Sığdır ile başa döner', async () => {
    await openPlantCell();
    await fireEvent.press(await screen.findByText('Not al'));
    await fireEvent.press(await screen.findByText('Yakınlaştır (+)'));
    await fireEvent.press(screen.getByText('Sığdır'));
    expect(screen.getByLabelText('bitki-hucresi-cizim')).toBeTruthy();
    expect(screen.getByText('Kalem')).toBeTruthy();
  });

  it('kayıt düğmeleri editör genişliğine sığar', async () => {
    mockedDimensions.mockReturnValue({ width: 320, height: 640, scale: 2, fontScale: 1 });
    await openPlantCell();
    await fireEvent.press(await screen.findByText('Not al'));
    const save = flattenStyle((await screen.findByLabelText('Notu kaydet')).props.style);
    const saveImage = flattenStyle(screen.getByLabelText('Görüntüyü kaydet').props.style);
    expect(save.width).toBe('100%');
    expect(save.maxWidth).toBe('100%');
    expect(saveImage.width).toBe('100%');
    expect(saveImage.maxWidth).toBe('100%');
  });

  it('editörde Geri taslağı silmeden sahneyi geri getirir', async () => {
    await openPlantCell();
    await fireEvent.press(await screen.findByText('Not al'));
    await fireEvent.changeText(await screen.findByLabelText('Başlık'), 'Yarım not');
    await fireEvent.changeText(screen.getByLabelText('Yazı notu'), 'Taslak yazı');
    await fireEvent.press(screen.getByLabelText('Geri'));
    expect(await screen.findByLabelText('bitki-hucresi-sahne zoom 1.00 donus 0.00 0.00')).toBeTruthy();
    expect(screen.queryByText('Kalem')).toBeNull();
    await fireEvent.press(await screen.findByText('Not al'));
    expect(await screen.findByDisplayValue('Yarım not')).toBeTruthy();
    expect(screen.getByDisplayValue('Taslak yazı')).toBeTruthy();
    expect(screen.queryByLabelText('bitki-hucresi-sahne zoom 1.00 donus 0.00 0.00')).toBeNull();
  });

  it('not alır, kaydeder ve listeler', async () => {
    await openPlantCell();
    await fireEvent.press(await screen.findByText('Not al'));
    await fireEvent.changeText(await screen.findByLabelText('Başlık'), 'Çekirdek notu');
    await fireEvent.changeText(screen.getByLabelText('Yazı notu'), 'Nükleus');
    await fireEvent.press(screen.getByText('Notu kaydet'));
    expect(await screen.findByText('3D not kaydedildi.')).toBeTruthy();
    expect(await screen.findByText('Çekirdek notu')).toBeTruthy();
    expect(await screen.findByLabelText('bitki-hucresi-sahne zoom 1.00 donus 0.00 0.00')).toBeTruthy();
  });

  it('aynı modelden ikinci notu ayrı kaydeder', async () => {
    await openPlantCell();
    await fireEvent.press(await screen.findByText('Not al'));
    await fireEvent.changeText(await screen.findByLabelText('Başlık'), 'Birinci not');
    await fireEvent.press(screen.getByText('Notu kaydet'));
    expect(await screen.findByText('Birinci not')).toBeTruthy();
    await fireEvent.press(await screen.findByText('Not al'));
    await fireEvent.changeText(await screen.findByLabelText('Başlık'), 'İkinci not');
    await fireEvent.press(screen.getByText('Notu kaydet'));
    expect(await screen.findByText('İkinci not')).toBeTruthy();
    expect(screen.getByText('Birinci not')).toBeTruthy();
    expect(screen.getByText('Bu modelin notları (2/50)')).toBeTruthy();
  });

  it('kayıtlı notu açar, yazıyı değiştirir ve onayla siler', async () => {
    const vault = await getNotesVault();
    const saved = await vault.upsert({
      title: 'Çekirdek notu',
      body: encodeModelNote(sampleNote()),
      tags: ['modelSketch', 'encrypted'],
    });
    await openPlantCell({ plantCellNoteId: saved.id });
    expect(await screen.findByDisplayValue('Çekirdek notu')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Yazı notu'), 'Güncel nükleus');
    await fireEvent.press(screen.getByText('Notu kaydet'));
    expect(await screen.findByText('3D not kaydedildi.')).toBeTruthy();
    await fireEvent.press(await screen.findByText('Çekirdek notu'));
    expect(await screen.findByDisplayValue('Güncel nükleus')).toBeTruthy();
    await fireEvent.press(screen.getByText('Notu sil'));
    expect(screen.getByText('Bu 3D not silinecek. Onaylıyor musunuz?')).toBeTruthy();
    await fireEvent.press(screen.getByText('Notu sil'));
    expect(await screen.findByText('3D not silindi.')).toBeTruthy();
    await waitFor(async () => {
      expect(await vault.list()).toHaveLength(0);
    });
  });

  it('başlığa göre arar', async () => {
    const vault = await getNotesVault();
    await vault.upsert({
      title: 'Çekirdek notu',
      body: encodeModelNote(sampleNote()),
      tags: ['modelSketch', 'encrypted'],
    });
    await vault.upsert({
      title: 'Kloroplast notu',
      body: encodeModelNote(sampleNote({ title: 'Kloroplast notu', text: 'Kloroplast' })),
      tags: ['modelSketch', 'encrypted'],
    });
    await openPlantCell();
    expect(await screen.findByText('Çekirdek notu')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Başlığa göre ara'), 'kloro');
    expect(screen.getByText('Kloroplast notu')).toBeTruthy();
    expect(screen.queryByText('Çekirdek notu')).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Başlığa göre ara'), 'yokboyle');
    expect(screen.getByText('Bu model için henüz not yok.')).toBeTruthy();
  });

  it('kalem hareketi bir çizgi üretir', async () => {
    await openPlantCell();
    await fireEvent.press(await screen.findByText('Not al'));
    const surface = await screen.findByLabelText('bitki-hucresi-cizim');
    const touchHistory = (pageX: number, pageY: number, stamp: number) => ({
      touchBank: [
        {
          touchActive: true,
          startPageX: 24,
          startPageY: 18,
          startTimeStamp: 1,
          currentPageX: pageX,
          currentPageY: pageY,
          currentTimeStamp: stamp,
          previousPageX: 24,
          previousPageY: 18,
          previousTimeStamp: 1,
        },
      ],
      numberActiveTouches: 1,
      indexOfSingleActiveTouch: 0,
      mostRecentTimeStamp: stamp,
    });
    const start = {
      nativeEvent: {
        locationX: 24,
        locationY: 18,
        pageX: 24,
        pageY: 18,
        touches: [{ pageX: 24, pageY: 18 }],
        shiftKey: false,
      },
      touchHistory: touchHistory(24, 18, 1),
    };
    const move = {
      nativeEvent: {
        locationX: 96,
        locationY: 54,
        pageX: 96,
        pageY: 54,
        touches: [{ pageX: 96, pageY: 54 }],
        shiftKey: false,
      },
      touchHistory: touchHistory(96, 54, 2),
    };
    await act(async () => {
      await surface.props.onResponderGrant(start);
      await surface.props.onResponderMove(move);
      await surface.props.onResponderRelease(move);
    });
    await fireEvent.changeText(screen.getByLabelText('Başlık'), 'Kalem çizgisi');
    await fireEvent.press(screen.getByText('Notu kaydet'));
    expect(await screen.findByText('3D not kaydedildi.')).toBeTruthy();
    const vault = await getNotesVault();
    const listed = await vault.list();
    const body = listed[0] ? JSON.parse(listed[0].body) as { strokes?: Array<{ points: Array<{ x: number; y: number }> }> } : null;
    expect(body?.strokes?.length).toBeGreaterThan(0);
    expect((body?.strokes?.[0]?.points.length ?? 0)).toBeGreaterThan(1);
  });

  it('çizim araçlarını gösterir', async () => {
    await openPlantCell();
    await fireEvent.press(await screen.findByText('Not al'));
    expect(await screen.findByText('Kalem')).toBeTruthy();
    expect(screen.getByText('Silgi')).toBeTruthy();
    expect(screen.getByText('Koyu')).toBeTruthy();
    expect(screen.getByText('Vurgu')).toBeTruthy();
    expect(screen.getByText('Uyarı')).toBeTruthy();
    expect(screen.getByText('Kalınlık 3')).toBeTruthy();
    expect(screen.getByText('Geri al')).toBeTruthy();
    expect(screen.getByText('İleri al')).toBeTruthy();
    expect(screen.getByText('Temizle')).toBeTruthy();
    await fireEvent.press(screen.getByText('Silgi'));
    await fireEvent.press(screen.getByText('Kalınlık 3'));
    expect(screen.getByText('Kalınlık 5')).toBeTruthy();
    await fireEvent.press(screen.getByText('Geri al'));
    await fireEvent.press(screen.getByText('İleri al'));
    await fireEvent.press(screen.getByText('Temizle'));
    await fireEvent.press(screen.getByText('Notu kaydet'));
    expect(await screen.findByText('3D not kaydedildi.')).toBeTruthy();
  });

  it('model yüklenemezse hata ve Tekrar Dene gösterir', async () => {
    globalThis.__MEDSIGHT_PLANT_CELL_FAIL = true;
    await openPlantCell();
    expect(await screen.findByText('Model yüklenemedi.')).toBeTruthy();
    globalThis.__MEDSIGHT_PLANT_CELL_FAIL = false;
    await fireEvent.press(screen.getByText('Tekrar Dene'));
    expect(await screen.findByLabelText('plant-cell-stage')).toBeTruthy();
  });

  it('sıfırla düğmesi görünür ve sahne etiketini ilk haline getirir', async () => {
    await openPlantCell();
    expect(await screen.findByLabelText('bitki-hucresi-sahne zoom 1.00 donus 0.00 0.00')).toBeTruthy();
    await fireEvent.press(screen.getByText('Sıfırla'));
    expect(screen.getByLabelText('bitki-hucresi-sahne zoom 1.00 donus 0.00 0.00')).toBeTruthy();
  });

  it('Notlarım içinde 3D notları ayrı gösterir', async () => {
    const vault = await getNotesVault();
    await vault.upsert({
      title: 'Çekirdek notu',
      body: encodeModelNote(sampleNote()),
      tags: ['modelSketch', 'encrypted'],
    });
    useAppStore.setState({
      locale: 'tr',
      onboardingComplete: true,
      authenticated: true,
      route: 'myNotes',
      connection: 'online',
      profile: { displayName: 'Ayşe Yılmaz', username: 'ayse_med', branch: 'nursing' },
    });
    await writeLegalAccepted(true);
    await render(<IndexScreen />);
    await fireEvent.press(await screen.findByText('3D notlar'));
    expect(await screen.findByText('Çekirdek notu')).toBeTruthy();
    expect(screen.getByText('3D not')).toBeTruthy();
    await fireEvent.press(screen.getByText('Modele göre'));
    expect(screen.getByText('Plant Cell, Color Coded by Organelle')).toBeTruthy();
  });

  it('karanlık temada ve %200 yazıda araçlar durur', async () => {
    mockedDimensions.mockReturnValue({ width: 320, height: 640, scale: 2, fontScale: 2 });
    await openPlantCell({ themePreference: 'dark', themeOverride: 'dark', fontScale: 2 });
    await fireEvent.press(await screen.findByText('Not al'));
    expect(await screen.findByText('Kalem')).toBeTruthy();
    expect(screen.getByLabelText('Yazı notu')).toBeTruthy();
    expect(screen.getByText('Notu kaydet')).toBeTruthy();
    expect(screen.getAllByText('Bitki Hücresi, Organellere Göre Renk Kodlaması').length).toBeGreaterThan(0);
  });

  it('açık temada çizim araçları ve not metni durur', async () => {
    await openPlantCell({ themePreference: 'light', themeOverride: 'light' });
    await fireEvent.press(await screen.findByText('Not al'));
    expect(await screen.findByText('Kalem')).toBeTruthy();
    expect(screen.getByLabelText('Yazı notu')).toBeTruthy();
    expect(screen.getByText('Notu kaydet')).toBeTruthy();
  });

  it('çevrimdışı bayrak kapalıyken taslak yazılmaz ve taslak metni görünmez', async () => {
    await openPlantCell({ connection: 'offline' });
    await fireEvent.press(await screen.findByText('Not al'));
    await fireEvent.changeText(await screen.findByLabelText('Başlık'), 'Yarım not');
    const vault = await getNotesVault();
    expect(await vault.listDrafts()).toHaveLength(0);
    expect(screen.queryByText('Yarım çizim yerel taslakta duruyor.')).toBeNull();
    expect(screen.queryByText('Bekleyen 3D notlar gönderiliyor.')).toBeNull();
  });

  it('çevrimdışı bayrak kapalıyken eski taslak sahneyi kapatmaz', async () => {
    const vault = await getNotesVault();
    await vault.saveDraft(encodeModelNote(sampleNote({ title: 'Yarım not' })), 'note');
    await openPlantCell();
    expect(await screen.findByLabelText('bitki-hucresi-sahne zoom 1.00 donus 0.00 0.00')).toBeTruthy();
    expect(screen.queryByDisplayValue('Yarım not')).toBeNull();
    expect(screen.queryByText('Yarım çizim yerel taslakta duruyor.')).toBeNull();
  });

  it('model not sınırına gelince anlaşılır mesaj çıkar', async () => {
    const vault = await getNotesVault();
    for (let index = 0; index < 50; index += 1) {
      await vault.upsert({
        title: `Not ${index}`,
        body: encodeModelNote(sampleNote({ title: `Not ${index}`, createdAt: index + 1, updatedAt: index + 1 })),
        tags: ['modelSketch', 'encrypted'],
      });
    }
    await openPlantCell();
    expect(await screen.findByText('Bu modelin notları (50/50)')).toBeTruthy();
    await fireEvent.press(await screen.findByText('Not al'));
    await fireEvent.press(await screen.findByText('Notu kaydet'));
    expect((await screen.findAllByText('Bu model için en fazla 50 not kaydedilebilir.')).length).toBeGreaterThan(0);
  });

  it('çevrimdışıyken kayıtlı 3D not listelenir', async () => {
    const vault = await getNotesVault();
    await vault.upsert({
      title: 'Çekirdek notu',
      body: encodeModelNote(sampleNote()),
      tags: ['modelSketch', 'encrypted'],
    });
    await openPlantCell({ connection: 'offline' });
    expect(await screen.findByText('Çekirdek notu')).toBeTruthy();
    await fireEvent.press(await screen.findByText('Not al'));
    expect(await screen.findByText('Kalem')).toBeTruthy();
  });

  it('çıkış yapılınca cihazdaki 3D notlar silinir', async () => {
    const vault = await getNotesVault();
    await vault.upsert({
      title: 'Çekirdek notu',
      body: encodeModelNote(sampleNote()),
      tags: ['modelSketch', 'encrypted'],
    });
    useAppStore.setState({
      locale: 'tr',
      onboardingComplete: true,
      authenticated: true,
      route: 'settings',
      connection: 'online',
      profile: { displayName: 'Ayşe Yılmaz', username: 'ayse_med', branch: 'nursing' },
    });
    await writeLegalAccepted(true);
    await render(<IndexScreen />);
    await fireEvent.press(await screen.findByText('Çıkış yap'));
    await waitFor(() => {
      expect(useAppStore.getState().authenticated).toBe(false);
    });
    const afterLogout = await getNotesVault();
    expect(await afterLogout.list()).toHaveLength(0);
  });

  it('hesap silme onayından sonra cihazdaki 3D notlar silinir', async () => {
    const vault = await getNotesVault();
    await vault.upsert({
      title: 'Çekirdek notu',
      body: encodeModelNote(sampleNote()),
      tags: ['modelSketch', 'encrypted'],
    });
    useAppStore.setState({
      locale: 'tr',
      onboardingComplete: true,
      authenticated: true,
      route: 'settings',
      connection: 'online',
      profile: { displayName: 'Ayşe Yılmaz', username: 'ayse_med', branch: 'nursing' },
    });
    await writeLegalAccepted(true);
    await render(<IndexScreen />);
    await fireEvent.press(await screen.findByText('Hesabı sil'));
    expect(screen.getByText('Silme talebi 30 gün geri alınabilir. Onaylıyor musunuz?')).toBeTruthy();
    await fireEvent.press(screen.getByText('Hesabı sil'));
    await waitFor(() => {
      expect(useAppStore.getState().authenticated).toBe(false);
    });
    const afterDelete = await getNotesVault();
    expect(await afterDelete.list()).toHaveLength(0);
  });
});
