import { Platform } from 'react-native';

import { pickBrowserFile, prepareBrowserFile, type PreparedUpload } from './prepare-image';

export type PhotoAccess = 'granted' | 'denied' | 'limited' | 'undetermined';

export type ListingPhotoResult =
  | { status: 'picked'; photo: PreparedUpload; access: PhotoAccess }
  | { status: 'canceled' }
  | { status: 'denied'; source: 'gallery' | 'camera' };

type PermissionLike = {
  granted: boolean;
  status?: string;
  accessPrivileges?: string;
};

export type ListingPhotoDeps = {
  platform: string;
  pickWebImage: (capture: boolean) => Promise<PreparedUpload | null>;
  getLibraryAccess: () => Promise<PhotoAccess>;
  launchLibrary: () => Promise<PreparedUpload | null>;
  getCameraAccess: () => Promise<PhotoAccess>;
  requestCamera: () => Promise<PhotoAccess>;
  launchCamera: () => Promise<PreparedUpload | null>;
};

export function accessFromPermission(permission: PermissionLike): PhotoAccess {
  if (permission.accessPrivileges === 'limited') {
    return 'limited';
  }
  if (permission.granted || permission.status === 'granted') {
    return 'granted';
  }
  if (permission.status === 'denied' || permission.status === 'restricted') {
    return 'denied';
  }
  return 'undetermined';
}

async function prepareNativeAsset(uri: string): Promise<PreparedUpload> {
  const Manipulator = await import('expo-image-manipulator');
  const manipulated = await Manipulator.manipulateAsync(
    uri,
    [{ resize: { width: 1600 } }],
    { compress: 0.86, format: Manipulator.SaveFormat.JPEG, base64: true },
  );
  if (!manipulated.base64) {
    throw new Error('Görsel hazırlanamadı');
  }
  return {
    filename: 'ilan.jpg',
    mime: 'image/jpeg',
    contentBase64: manipulated.base64,
    width: manipulated.width,
    height: manipulated.height,
  };
}

async function pickWebImage(capture: boolean): Promise<PreparedUpload | null> {
  const file = await pickBrowserFile(capture);
  if (!file) return null;
  if (!file.type.startsWith('image/')) {
    throw new Error('Yalnızca fotoğraf seçilebilir');
  }
  return prepareBrowserFile(file);
}

async function defaultGetLibraryAccess(): Promise<PhotoAccess> {
  const ImagePicker = await import('expo-image-picker');
  return accessFromPermission(await ImagePicker.getMediaLibraryPermissionsAsync());
}

async function defaultLaunchLibrary(): Promise<PreparedUpload | null> {
  const ImagePicker = await import('expo-image-picker');
  const result = await ImagePicker.launchImageLibraryAsync({
    quality: 0.8,
    exif: false,
    mediaTypes: ['images'],
  });
  const asset = result.assets?.[0];
  if (result.canceled || !asset) {
    return null;
  }
  return prepareNativeAsset(asset.uri);
}

async function defaultGetCameraAccess(): Promise<PhotoAccess> {
  const ImagePicker = await import('expo-image-picker');
  return accessFromPermission(await ImagePicker.getCameraPermissionsAsync());
}

async function defaultRequestCamera(): Promise<PhotoAccess> {
  const ImagePicker = await import('expo-image-picker');
  return accessFromPermission(await ImagePicker.requestCameraPermissionsAsync());
}

async function defaultLaunchCamera(): Promise<PreparedUpload | null> {
  const ImagePicker = await import('expo-image-picker');
  const result = await ImagePicker.launchCameraAsync({ quality: 0.8, exif: false });
  const asset = result.assets?.[0];
  if (result.canceled || !asset) {
    return null;
  }
  return prepareNativeAsset(asset.uri);
}

export function createListingPhotoDeps(): ListingPhotoDeps {
  return {
    platform: Platform.OS,
    pickWebImage,
    getLibraryAccess: defaultGetLibraryAccess,
    launchLibrary: defaultLaunchLibrary,
    getCameraAccess: defaultGetCameraAccess,
    requestCamera: defaultRequestCamera,
    launchCamera: defaultLaunchCamera,
  };
}

export async function pickListingGallery(deps: ListingPhotoDeps = createListingPhotoDeps()): Promise<ListingPhotoResult> {
  if (deps.platform === 'web') {
    const photo = await deps.pickWebImage(false);
    return photo ? { status: 'picked', photo, access: 'granted' } : { status: 'canceled' };
  }

  const access = await deps.getLibraryAccess();
  try {
    const photo = await deps.launchLibrary();
    if (!photo) {
      return access === 'denied' ? { status: 'denied', source: 'gallery' } : { status: 'canceled' };
    }
    return { status: 'picked', photo, access: access === 'limited' ? 'limited' : 'granted' };
  } catch {
    return { status: 'denied', source: 'gallery' };
  }
}

export async function pickListingCamera(deps: ListingPhotoDeps = createListingPhotoDeps()): Promise<ListingPhotoResult> {
  if (deps.platform === 'web') {
    const photo = await deps.pickWebImage(true);
    return photo ? { status: 'picked', photo, access: 'granted' } : { status: 'canceled' };
  }

  let access = await deps.getCameraAccess();
  if (access === 'undetermined' || access === 'denied') {
    access = await deps.requestCamera();
  }
  if (access === 'denied') {
    return { status: 'denied', source: 'camera' };
  }
  try {
    const photo = await deps.launchCamera();
    return photo ? { status: 'picked', photo, access: 'granted' } : { status: 'canceled' };
  } catch {
    return { status: 'denied', source: 'camera' };
  }
}

export async function openAppSettings(): Promise<void> {
  const { Linking } = await import('react-native');
  await Linking.openSettings();
}
