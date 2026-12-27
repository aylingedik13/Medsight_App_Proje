import { bottomTabs, spacing, touchTarget, type BottomTabId, type ThemeTokens } from '@medsight/shared';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { Glyph, type GlyphName } from '@/components/ui/glyph';
import { useCopy } from '@/i18n/use-copy';
import { useAppStore } from '@/state/app-store';

const tabGlyph: Record<BottomTabId, GlyphName> = {
  home: 'home',
  discover: 'discover',
  sigi: 'sigi',
  myNotes: 'notes',
  profile: 'profile',
};

export function BottomNav({ tokens }: { tokens: ThemeTokens }) {
  const { t } = useCopy();
  const route = useAppStore((state) => state.route);
  const setTab = useAppStore((state) => state.setTab);

  return (
    <View
      accessibilityRole="tablist"
      style={{
        flexDirection: 'row',
        alignItems: 'flex-end',
        justifyContent: 'space-around',
        backgroundColor: tokens.navBg,
        borderTopWidth: 1,
        borderTopColor: tokens.border,
        paddingHorizontal: spacing.xs,
        paddingTop: spacing.sm,
        paddingBottom: spacing.sm,
      }}
    >
      {bottomTabs.map((tab) => {
        const selected = route === tab;
        const isSigi = tab === 'sigi';
        return (
          <Pressable
            key={tab}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={t(tab)}
            onPress={() => setTab(tab)}
            style={{
              minWidth: touchTarget,
              minHeight: touchTarget,
              alignItems: 'center',
              justifyContent: 'center',
              gap: 2,
              flex: 1,
              paddingHorizontal: 2,
            }}
          >
            <View
              style={{
                width: isSigi ? 52 : touchTarget,
                height: isSigi ? 52 : touchTarget,
                borderRadius: 26,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: isSigi ? tokens.accentFill : 'transparent',
              }}
            >
              <Glyph
                name={tabGlyph[tab]}
                tokens={tokens}
                color={isSigi ? tokens.accentFillText : selected ? tokens.accent : tokens.muted}
              />
            </View>
            {isSigi ? null : (
              <AppText
                tokens={tokens}
                size="xs"
                weight={selected ? 'semibold' : 'regular'}
                numberOfLines={1}
                style={{ color: selected ? tokens.accent : tokens.muted, textAlign: 'center' }}
              >
                {t(tab)}
              </AppText>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}
