import {
  accessFromPermission,
  pickListingCamera,
  pickListingGallery,
  type ListingPhotoDeps,
  type PhotoAccess,
} from './listing-photo';
import type { PreparedUpload } from './prepare-image';

const photo: PreparedUpload = {
  filename: 'ilan.jpg',
  mime: 'image/jpeg',
  contentBase64: 'abc',
  width: 100,
  height: 80,
};

function deps(overrides: Partial<ListingPhotoDeps> = {}): ListingPhotoDeps {
  return {
    platform: 'ios',
    pickWebImage: async () => photo,
    getLibraryAccess: async () => 'granted',
    launchLibrary: async () => photo,
    getCameraAccess: async () => 'granted',
    requestCamera: async () => 'granted',
    launchCamera: async () => photo,
    ...overrides,
  };
}

describe('ilan fotoğraf izni', () => {
  it('izin verilince galeriden seçilen fotoğrafı alır', async () => {
    const launchLibrary = jest.fn(async () => photo);
    const result = await pickListingGallery(deps({ getLibraryAccess: async () => 'granted', launchLibrary }));
    expect(result).toEqual({ status: 'picked', photo, access: 'granted' });
    expect(launchLibrary).toHaveBeenCalledTimes(1);
  });

  it('izin reddedilince hata fırlatmadan denied döner', async () => {
    const result = await pickListingGallery(
      deps({
        getLibraryAccess: async () => 'denied',
        launchLibrary: async () => {
          throw new Error('blocked');
        },
      }),
    );
    expect(result).toEqual({ status: 'denied', source: 'gallery' });
  });

  it('sınırlı erişimde seçilen fotoğrafla çalışır', async () => {
    const launchLibrary = jest.fn(async () => photo);
    const result = await pickListingGallery(deps({ getLibraryAccess: async () => 'limited', launchLibrary }));
    expect(result).toEqual({ status: 'picked', photo, access: 'limited' });
    expect(launchLibrary).toHaveBeenCalledTimes(1);
  });

  it('kamera izni reddedilince denied döner', async () => {
    const launchCamera = jest.fn(async () => photo);
    const result = await pickListingCamera(
      deps({
        getCameraAccess: async () => 'undetermined',
        requestCamera: async () => 'denied',
        launchCamera,
      }),
    );
    expect(result).toEqual({ status: 'denied', source: 'camera' });
    expect(launchCamera).not.toHaveBeenCalled();
  });

  it('webde dosya seçici kullanır ve galeri izni sormaz', async () => {
    const getLibraryAccess = jest.fn(async (): Promise<PhotoAccess> => 'denied');
    const pickWebImage = jest.fn(async () => photo);
    const result = await pickListingGallery(deps({ platform: 'web', getLibraryAccess, pickWebImage }));
    expect(result.status).toBe('picked');
    expect(pickWebImage).toHaveBeenCalledWith(false);
    expect(getLibraryAccess).not.toHaveBeenCalled();
  });

  it('seçici hatasında failed döner', async () => {
    const result = await pickListingGallery(
      deps({
        getLibraryAccess: async () => 'granted',
        launchLibrary: async () => {
          throw new Error('native crash');
        },
      }),
    );
    expect(result).toEqual({ status: 'failed' });
  });

  it('sınırlı izni granted saymaz', () => {
    expect(accessFromPermission({ granted: true, accessPrivileges: 'limited' })).toBe('limited');
    expect(accessFromPermission({ granted: false, status: 'denied' })).toBe('denied');
    expect(accessFromPermission({ granted: true, status: 'granted' })).toBe('granted');
  });
});
