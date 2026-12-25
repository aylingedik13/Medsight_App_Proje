import { themeTokens, type ThemeName, type ThemeTokens } from '@medsight/shared';
import { useColorScheme } from 'react-native';

import { useAppStore } from '@/state/app-store';

export function useAppTheme(): { name: ThemeName; tokens: ThemeTokens } {
  const system = useColorScheme() === 'dark' ? 'dark' : 'light';
  const override = useAppStore((state) => state.themeOverride);
  const name = override ?? system;
  return { name, tokens: themeTokens[name] };
}
