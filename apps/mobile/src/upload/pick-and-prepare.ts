import { Platform } from 'react-native';

import { pickBrowserFile, prepareBrowserFile, type PreparedUpload } from './prepare-image';

export async function pickAndPrepare(capture: boolean): Promise<PreparedUpload | 'denied' | null> {
  if (Platform.OS === 'web') {
    const file = await pickBrowserFile(capture);
    if (!file) return null;
    return prepareBrowserFile(file);
  }

  try {
    const ImagePicker = await import('expo-image-picker');
    const permission = capture
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      return 'denied';
    }
    const result = capture
      ? await ImagePicker.launchCameraAsync({ quality: 0.8, exif: false })
      : await ImagePicker.launchImageLibraryAsync({ quality: 0.8, exif: false, mediaTypes: ['images'] });
    if (result.canceled || !result.assets[0]) {
      return null;
    }
    const asset = result.assets[0];
    const Manipulator = await import('expo-image-manipulator');
    const manipulated = await Manipulator.manipulateAsync(
      asset.uri,
      [{ resize: { width: 1600 } }],
      { compress: 0.86, format: Manipulator.SaveFormat.JPEG, base64: true },
    );
    if (!manipulated.base64) {
      throw new Error('Görsel hazırlanamadı');
    }
    return {
      filename: 'upload.jpg',
      mime: 'image/jpeg',
      contentBase64: manipulated.base64,
      width: manipulated.width,
      height: manipulated.height,
    };
  } catch {
    return 'denied';
  }
}
