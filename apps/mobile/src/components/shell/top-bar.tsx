import { spacing, touchTarget, type ThemeTokens } from '@medsight/shared';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { Glyph } from '@/components/ui/glyph';
import { useCopy } from '@/i18n/use-copy';
import { useDmAccess } from '@/state/dm-access';
import { useAppStore } from '@/state/app-store';

export function TopBar({ tokens }: { tokens: ThemeTokens }) {
  const { t } = useCopy();
  const setDrawerOpen = useAppStore((state) => state.setDrawerOpen);
  const setRoute = useAppStore((state) => state.setRoute);
  const openMessages = useAppStore((state) => state.openMessages);
  const dmAllowed = useDmAccess();

  return (
    <View
      style={{
        minHeight: 56,
        paddingHorizontal: spacing.md,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: tokens.bg,
        gap: spacing.sm,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flex: 1, minWidth: 0 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('menuOpen')}
          onPress={() => setDrawerOpen(true)}
          style={{
            minWidth: touchTarget,
            minHeight: touchTarget,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Glyph name="menu" tokens={tokens} />
        </Pressable>
        <AppText
          tokens={tokens}
          weight="bold"
          size="lg"
          accessibilityRole="header"
          numberOfLines={1}
          style={{ flexShrink: 1 }}
        >
          {t('appName')}
        </AppText>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', flexShrink: 0 }}>
        {dmAllowed === false ? (
          <AppText tokens={tokens} size="sm" tone="muted" numberOfLines={2} style={{ maxWidth: 160 }}>
            {t('dmAdultOnly')}
          </AppText>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('messages')}
            onPress={() => openMessages('list')}
            style={{
              minWidth: touchTarget,
              minHeight: touchTarget,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Glyph name="mail" tokens={tokens} />
          </Pressable>
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('profile')}
          onPress={() => setRoute('profile')}
          style={{
            minWidth: touchTarget,
            minHeight: touchTarget,
            borderRadius: 22,
            backgroundColor: tokens.badgeBg,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <AppText tokens={tokens} size="sm" weight="semibold" style={{ color: tokens.badgeText }}>
            AY
          </AppText>
        </Pressable>
      </View>
    </View>
  );
}
