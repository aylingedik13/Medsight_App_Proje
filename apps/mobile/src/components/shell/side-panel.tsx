import { drawerGroups, spacing, touchTarget, type ThemeTokens } from '@medsight/shared';
import { Pressable, ScrollView, View } from 'react-native';

import { AppButton } from '@/components/ui/app-button';
import { AppText } from '@/components/ui/app-text';
import { useCopy } from '@/i18n/use-copy';
import { useAppStore } from '@/state/app-store';
import { useAppTheme } from '@/theme/use-app-theme';

export function SidePanel({ tokens }: { tokens: ThemeTokens }) {
  const { t } = useCopy();
  const { name } = useAppTheme();
  const route = useAppStore((state) => state.route);
  const setRoute = useAppStore((state) => state.setRoute);
  const setTab = useAppStore((state) => state.setTab);
  const toggleLocale = useAppStore((state) => state.toggleLocale);
  const toggleTheme = useAppStore((state) => state.toggleTheme);

  return (
    <View
      style={{
        width: 280,
        borderRightWidth: 1,
        borderRightColor: tokens.border,
        backgroundColor: tokens.surface,
      }}
    >
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}>
        <AppText tokens={tokens} weight="bold" size="lg">
          {t('appName')}
        </AppText>
        {(['home', 'discover', 'sigi', 'myNotes', 'profile'] as const).map((tab) => (
          <Pressable
            key={tab}
            accessibilityRole="button"
            accessibilityLabel={t(tab)}
            accessibilityState={{ selected: route === tab }}
            onPress={() => setTab(tab)}
            style={{ minHeight: touchTarget, justifyContent: 'center' }}
          >
            <AppText tokens={tokens} weight={route === tab ? 'semibold' : 'regular'}>
              {t(tab)}
            </AppText>
          </Pressable>
        ))}
        {drawerGroups.map((group) => (
          <View key={group.id} style={{ gap: spacing.xs }}>
            <AppText tokens={tokens} tone="muted" size="xs" weight="semibold">
              {t(group.titleKey)}
            </AppText>
            {group.items.map((item) => (
              <Pressable
                key={item}
                accessibilityRole="button"
                accessibilityLabel={t(item)}
                accessibilityState={{ selected: route === item }}
                onPress={() => setRoute(item)}
                style={{
                  minHeight: touchTarget,
                  justifyContent: 'center',
                  paddingHorizontal: spacing.sm,
                  backgroundColor: route === item ? tokens.selectedBg : 'transparent',
                  borderRadius: 12,
                }}
              >
                <AppText tokens={tokens}>{t(item)}</AppText>
              </Pressable>
            ))}
          </View>
        ))}
        <AppButton tokens={tokens} variant="secondary" label={t('settings')} onPress={() => setRoute('settings')} />
        <AppButton tokens={tokens} variant="secondary" label={t('languageToggle')} onPress={toggleLocale} />
        <AppButton tokens={tokens} variant="secondary" label={t('themeSwitch')} onPress={() => toggleTheme(name)} />
      </ScrollView>
    </View>
  );
}
