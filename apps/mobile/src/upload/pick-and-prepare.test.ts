import { Platform } from 'react-native';

import { pickAndPrepare } from './pick-and-prepare';

const mockGetPending = jest.fn();
const mockRequestLibrary = jest.fn();
const mockLaunchLibrary = jest.fn();
const mockManipulate = jest.fn();

jest.mock('expo-image-picker', () => ({
  getPendingResultAsync: (...args: unknown[]) => mockGetPending(...args),
  requestMediaLibraryPermissionsAsync: (...args: unknown[]) => mockRequestLibrary(...args),
  requestCameraPermissionsAsync: jest.fn(),
  launchImageLibraryAsync: (...args: unknown[]) => mockLaunchLibrary(...args),
  launchCameraAsync: jest.fn(),
}));

jest.mock('expo-image-manipulator', () => ({
  manipulateAsync: (...args: unknown[]) => mockManipulate(...args),
  SaveFormat: { JPEG: 'jpeg' },
}));

describe('fotoğraf seçici', () => {
  const originalOs = Platform.OS;

  beforeEach(() => {
    mockGetPending.mockReset();
    mockRequestLibrary.mockReset();
    mockLaunchLibrary.mockReset();
    mockManipulate.mockReset();
    Object.defineProperty(Platform, 'OS', { configurable: true, value: 'android' });
  });

  afterEach(() => {
    Object.defineProperty(Platform, 'OS', { configurable: true, value: originalOs });
  });

  it('izin reddini failed saymaz', async () => {
    mockGetPending.mockResolvedValue(null);
    mockRequestLibrary.mockResolvedValue({ granted: false });
    await expect(pickAndPrepare(false)).resolves.toBe('denied');
  });

  it('seçici hatasında çökmeden failed döner', async () => {
    mockGetPending.mockResolvedValue(null);
    mockRequestLibrary.mockResolvedValue({ granted: true });
    mockLaunchLibrary.mockRejectedValue(new Error('native crash'));
    await expect(pickAndPrepare(false)).resolves.toBe('failed');
  });

  it('Android bekleyen sonucu kurtarır ve en uzun kenarı küçültür', async () => {
    mockGetPending.mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'file://pending.jpg', width: 1200, height: 2400 }],
    });
    mockManipulate.mockResolvedValue({
      base64: 'abcd',
      width: 800,
      height: 1600,
    });
    const result = await pickAndPrepare(false);
    expect(result).toMatchObject({ filename: 'upload.jpg', mime: 'image/jpeg', width: 800, height: 1600 });
    expect(mockManipulate).toHaveBeenCalledWith(
      'file://pending.jpg',
      [{ resize: { height: 1600 } }],
      expect.objectContaining({ compress: 0.8 }),
    );
    expect(mockLaunchLibrary).not.toHaveBeenCalled();
  });
});
