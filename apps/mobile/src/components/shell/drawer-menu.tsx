import { drawerGroups, radius, spacing, touchTarget, type ThemeTokens } from '@medsight/shared';
import { useEffect } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';

import { AppButton } from '@/components/ui/app-button';
import { AppText } from '@/components/ui/app-text';
import { Glyph, type GlyphName } from '@/components/ui/glyph';
import { useCopy } from '@/i18n/use-copy';
import { useAppStore } from '@/state/app-store';
import { useAppTheme } from '@/theme/use-app-theme';

const itemGlyph: Record<string, GlyphName> = {
  catalogs: 'catalogs',
  lectureNotes: 'lectureNotes',
  lesson3d: 'lesson3d',
  articles: 'articles',
  cases: 'cases',
  staffTools: 'cases',
  myNotes: 'myNotes',
  opportunities: 'opportunities',
  market: 'opportunities',
  news: 'news',
};

export function DrawerMenu({ tokens }: { tokens: ThemeTokens }) {
  const { t } = useCopy();
  const { name } = useAppTheme();
  const open = useAppStore((state) => state.drawerOpen);
  const route = useAppStore((state) => state.route);
  const setDrawerOpen = useAppStore((state) => state.setDrawerOpen);
  const setRoute = useAppStore((state) => state.setRoute);
  const toggleLocale = useAppStore((state) => state.toggleLocale);
  const toggleTheme = useAppStore((state) => state.toggleTheme);

  useEffect(() => {
    if (!open || typeof document === 'undefined') {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setDrawerOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, setDrawerOpen]);

  return (
    <Modal
      visible={open}
      transparent
      animationType="fade"
      onRequestClose={() => setDrawerOpen(false)}
      accessibilityViewIsModal
    >
      <View style={{ flex: 1, flexDirection: 'row' }}>
        <View
          accessibilityRole="menu"
          style={{
            width: '88%',
            maxWidth: 360,
            backgroundColor: tokens.bg,
            paddingTop: spacing.xl,
            paddingBottom: spacing.lg,
          }}
        >
          <View style={{ paddingHorizontal: spacing.lg, gap: spacing.sm }}>
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('menuClose')}
                onPress={() => setDrawerOpen(false)}
                style={{
                  minWidth: touchTarget,
                  minHeight: touchTarget,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <AppText tokens={tokens} weight="bold">
                  ×
                </AppText>
              </Pressable>
            </View>
            <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'center' }}>
              <View
                accessibilityLabel={t('profilePhoto')}
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 28,
                  backgroundColor: tokens.badgeBg,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <AppText tokens={tokens} size="sm" weight="semibold" style={{ color: tokens.badgeText }}>
                  {t('photoPlaceholder')}
                </AppText>
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <AppText tokens={tokens} weight="bold">
                  {t('placeholderUser')}
                </AppText>
                <AppText tokens={tokens} tone="muted" size="sm">
                  {t('placeholderBranch')} · {t('academicApproved')}
                </AppText>
                <AppText tokens={tokens} tone="accent" size="sm" weight="semibold">
                  {t('addPhoto')}
                </AppText>
              </View>
            </View>
          </View>

          <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}>
            {drawerGroups.map((group) => (
              <View key={group.id} style={{ gap: spacing.xs }}>
                <AppText tokens={tokens} tone="muted" size="xs" weight="semibold">
                  {t(group.titleKey)}
                </AppText>
                {group.items.map((item) => {
                  const selected = route === item;
                  return (
                    <Pressable
                      key={item}
                      accessibilityRole="menuitem"
                      accessibilityState={{ selected }}
                      accessibilityLabel={t(item)}
                      onPress={() => setRoute(item)}
                      style={{
                        minHeight: touchTarget,
                        borderRadius: radius.md,
                        paddingHorizontal: spacing.md,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: spacing.md,
                        backgroundColor: selected ? tokens.selectedBg : 'transparent',
                      }}
                    >
                      <Glyph
                        name={itemGlyph[item] ?? 'catalogs'}
                        tokens={tokens}
                        color={selected ? tokens.accent : tokens.text}
                      />
                      <AppText tokens={tokens} weight={selected ? 'semibold' : 'medium'}>
                        {t(item)}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </ScrollView>

          <View
            style={{
              marginHorizontal: spacing.lg,
              padding: spacing.md,
              borderRadius: radius.lg,
              backgroundColor: tokens.surface,
              gap: spacing.sm,
            }}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm }}>
              <AppText tokens={tokens} size="sm">
                {t('sigiQuotaToday')}
              </AppText>
              <AppText tokens={tokens} size="sm" weight="semibold" tabular>
                7 / 20
              </AppText>
            </View>
            <View
              accessibilityRole="progressbar"
              accessibilityValue={{ min: 0, max: 20, now: 7 }}
              style={{
                height: 8,
                borderRadius: radius.pill,
                backgroundColor: tokens.surfaceMuted,
                overflow: 'hidden',
              }}
            >
              <View style={{ width: '35%', height: 8, backgroundColor: tokens.accent }} />
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
              <AppButton
                tokens={tokens}
                variant="secondary"
                label={t('settings')}
                onPress={() => setRoute('settings')}
                style={{ flexGrow: 1 }}
              />
              <AppButton
                tokens={tokens}
                variant="secondary"
                label={t('languageToggle')}
                onPress={toggleLocale}
                style={{ flexGrow: 1 }}
              />
              <AppButton
                tokens={tokens}
                variant="secondary"
                label={t('themeSwitch')}
                onPress={() => toggleTheme(name)}
                style={{ flexGrow: 1 }}
              />
            </View>
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('close')}
          onPress={() => setDrawerOpen(false)}
          style={{ flex: 1, backgroundColor: tokens.overlay, opacity: 0.62 }}
        />
      </View>
    </Modal>
  );
}
