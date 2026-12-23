import { useMemo, useState } from 'react';
import {
  PixelRatio,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { skeletonCopy as copy, skeletonTheme, type SkeletonThemeName as ThemeName } from '@/constants/skeleton';

export default function HomeScreen() {
  const systemScheme = useColorScheme();
  const [override, setOverride] = useState<ThemeName | null>(null);
  const themeName: ThemeName = override ?? (systemScheme === 'dark' ? 'dark' : 'light');
  const theme = skeletonTheme[themeName];
  const fontScale = PixelRatio.getFontScale();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text allowFontScaling maxFontSizeMultiplier={3} style={styles.kicker}>
          {copy.appName}
        </Text>
        <Text allowFontScaling maxFontSizeMultiplier={3} style={styles.title} accessibilityRole="header">
          {copy.skeletonTitle}
        </Text>
        <Text allowFontScaling maxFontSizeMultiplier={3} style={styles.body}>
          {copy.skeletonBody}
        </Text>

        <View style={styles.warning} accessibilityRole="text">
          <Text allowFontScaling maxFontSizeMultiplier={3} style={styles.warningText}>
            {copy.educationWarning}
          </Text>
        </View>

        <Text allowFontScaling maxFontSizeMultiplier={3} style={styles.meta}>
          {themeName === 'dark' ? copy.themeDark : copy.themeLight}
        </Text>
        <Text allowFontScaling maxFontSizeMultiplier={3} style={styles.meta}>
          {copy.fontScale}: {fontScale.toFixed(2)}
        </Text>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={copy.themeToggle}
          onPress={() => setOverride(themeName === 'dark' ? 'light' : 'dark')}
          style={styles.button}
        >
          <Text allowFontScaling maxFontSizeMultiplier={3} style={styles.buttonText}>
            {copy.themeToggle}
          </Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

function createStyles(theme: (typeof skeletonTheme)[ThemeName]) {
  return StyleSheet.create({
    safe: {
      flex: 1,
      backgroundColor: theme.bg,
    },
    content: {
      flexGrow: 1,
      padding: 24,
      gap: 16,
    },
    kicker: {
      color: theme.muted,
      fontSize: 14,
      lineHeight: 20,
      fontWeight: '600',
    },
    title: {
      color: theme.text,
      fontSize: 28,
      lineHeight: 36,
      fontWeight: '700',
    },
    body: {
      color: theme.text,
      fontSize: 16,
      lineHeight: 24,
    },
    warning: {
      backgroundColor: theme.warningBg,
      borderColor: theme.border,
      borderWidth: 1,
      borderRadius: 12,
      padding: 16,
    },
    warningText: {
      color: theme.warningText,
      fontSize: 16,
      lineHeight: 24,
      fontWeight: '600',
    },
    meta: {
      color: theme.muted,
      fontSize: 14,
      lineHeight: 20,
    },
    button: {
      minHeight: 44,
      minWidth: 44,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.buttonBg,
      borderRadius: 12,
      paddingHorizontal: 16,
      paddingVertical: 12,
    },
    buttonText: {
      color: theme.buttonText,
      fontSize: 16,
      lineHeight: 24,
      fontWeight: '700',
    },
  });
}
