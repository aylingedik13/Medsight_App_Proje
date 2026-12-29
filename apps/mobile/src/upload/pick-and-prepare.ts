import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import { pickBrowserFile, prepareBrowserFile, prepareNativeImage, type PreparedUpload } from './prepare-image';

export type PickPrepareResult = PreparedUpload | 'denied' | 'failed' | null;

type PendingAsset = { uri: string; width?: number; height?: number };

function isPickerError(value: unknown): boolean {
  return Boolean(value && typeof value === 'object' && 'code' in value && !('canceled' in value));
}

export async function readPendingPickerAsset(): Promise<PendingAsset | 'failed' | null> {
  if (Platform.OS !== 'android') {
    return null;
  }
  try {
    const pending = await ImagePicker.getPendingResultAsync();
    if (!pending) {
      return null;
    }
    if (isPickerError(pending)) {
      return 'failed';
    }
    if (!('canceled' in pending) || pending.canceled || !pending.assets?.[0]) {
      return null;
    }
    const asset = pending.assets[0];
    return { uri: asset.uri, width: asset.width, height: asset.height };
  } catch {
    return 'failed';
  }
}

export async function pickAndPrepare(capture: boolean): Promise<PickPrepareResult> {
  if (Platform.OS === 'web') {
    try {
      const file = await pickBrowserFile(capture);
      if (!file) return null;
      return await prepareBrowserFile(file);
    } catch {
      return 'failed';
    }
  }

  try {
    const pending = await readPendingPickerAsset();
    if (pending === 'failed') {
      return 'failed';
    }
    if (pending) {
      return await prepareNativeImage(pending.uri, pending.width, pending.height);
    }

    const permission = capture
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      return 'denied';
    }
    const result = capture
      ? await ImagePicker.launchCameraAsync({ quality: 0.8, exif: false })
      : await ImagePicker.launchImageLibraryAsync({ quality: 0.8, exif: false, mediaTypes: ['images'] });
    const asset = result.assets?.[0];
    if (result.canceled || !asset) {
      return null;
    }
    return await prepareNativeImage(asset.uri, asset.width, asset.height);
  } catch {
    return 'failed';
  }
}
