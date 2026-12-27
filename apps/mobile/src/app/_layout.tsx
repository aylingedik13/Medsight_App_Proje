import plexSans from '../../assets/fonts/IBMPlexSans-Regular.ttf';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { applyLayoutDirection } from '@/i18n/apply-layout-direction';
import { useAppStore } from '@/state/app-store';
import { useAppTheme } from '@/theme/use-app-theme';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const { name } = useAppTheme();
  const locale = useAppStore((state) => state.locale);
  const [loaded] = useFonts({
    'IBMPlexSans-Regular': plexSans,
  });

  useEffect(() => {
    applyLayoutDirection(locale);
  }, [locale]);

  useEffect(() => {
    if (loaded) {
      void SplashScreen.hideAsync();
    }
  }, [loaded]);

  if (!loaded) {
    return null;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style={name === 'dark' ? 'light' : 'dark'} />
        <Stack screenOptions={{ headerShown: false }} />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
