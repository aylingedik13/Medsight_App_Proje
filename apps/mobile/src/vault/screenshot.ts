import * as ScreenCapture from 'expo-screen-capture';
import { Platform } from 'react-native';

export async function enableScreenshotGuard(): Promise<void> {
  if (Platform.OS === 'web') {
    return;
  }
  await ScreenCapture.preventScreenCaptureAsync();
}

export async function disableScreenshotGuard(): Promise<void> {
  if (Platform.OS === 'web') {
    return;
  }
  await ScreenCapture.allowScreenCaptureAsync();
}
