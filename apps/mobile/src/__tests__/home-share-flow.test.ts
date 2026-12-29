import { addHomeStory, shareHomeMedia } from '../screens/home-share-flow';
import { apiFetch } from '../auth/session';
import { pickAndPrepare } from '../upload/pick-and-prepare';

jest.mock('../auth/session', () => ({
  apiFetch: jest.fn(),
}));

jest.mock('../upload/pick-and-prepare', () => ({
  pickAndPrepare: jest.fn(),
}));

const mockedFetch = apiFetch as jest.MockedFunction<typeof apiFetch>;
const mockedPick = pickAndPrepare as jest.MockedFunction<typeof pickAndPrepare>;

describe('ana sayfa paylaşım akışı', () => {
  beforeEach(() => {
    mockedFetch.mockReset();
    mockedPick.mockReset();
  });

  it('kamera görseli yüklenince yükleme kimliği döner', async () => {
    mockedPick.mockResolvedValue({
      filename: 'paylas.jpg',
      mime: 'image/jpeg',
      contentBase64: 'abc',
      width: 10,
      height: 10,
    });
    mockedFetch.mockResolvedValue({
      ok: true,
      json: async () => ({ uploadId: 'up-1' }),
    } as Response);
    await expect(shareHomeMedia(true)).resolves.toEqual({ status: 'uploaded', uploadId: 'up-1' });
    expect(mockedPick).toHaveBeenCalledWith(true);
  });

  it('izin reddedilince yükleme yapmaz', async () => {
    mockedPick.mockResolvedValue('denied');
    await expect(shareHomeMedia(false)).resolves.toEqual({ status: 'denied' });
    expect(mockedFetch).not.toHaveBeenCalled();
  });

  it('seçim iptal edilince yükleme yapmaz', async () => {
    mockedPick.mockResolvedValue(null);
    await expect(shareHomeMedia(false)).resolves.toEqual({ status: 'cancelled' });
    expect(mockedFetch).not.toHaveBeenCalled();
  });

  it('hikâye ekleme başarısız olursa false döner', async () => {
    mockedFetch.mockResolvedValue({ ok: false, json: async () => ({}) } as Response);
    await expect(addHomeStory('tr')).resolves.toBe(false);
  });

  it('hikâye ekleme başarılı olursa true döner', async () => {
    mockedFetch.mockResolvedValue({ ok: true, json: async () => ({}) } as Response);
    await expect(addHomeStory('tr')).resolves.toBe(true);
    expect(mockedFetch).toHaveBeenCalledWith('/feed/stories', {
      method: 'POST',
      body: JSON.stringify({ schema_version: 1, text: 'Hikâye ekle' }),
    });
  });
});
