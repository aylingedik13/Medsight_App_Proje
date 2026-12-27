import { spacing, touchTarget, type ThemeTokens } from '@medsight/shared';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { Glyph } from '@/components/ui/glyph';
import { useCopy } from '@/i18n/use-copy';
import { useAppStore } from '@/state/app-store';

export function ScreenHeader({
  tokens,
  title,
  right,
}: {
  tokens: ThemeTokens;
  title: string;
  right?: ReactNode;
}) {
  const { t } = useCopy();
  const setRoute = useAppStore((state) => state.setRoute);
  return (
    <View
      style={{
        minHeight: 56,
        paddingHorizontal: spacing.md,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: tokens.bg,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('back')}
        onPress={() => setRoute('home')}
        style={{ minWidth: touchTarget, minHeight: touchTarget, justifyContent: 'center' }}
      >
        <Glyph name="back" tokens={tokens} />
      </Pressable>
      <AppText tokens={tokens} size="lg" weight="bold" accessibilityRole="header" style={{ flex: 1, textAlign: 'center' }}>
        {title}
      </AppText>
      <View style={{ minWidth: touchTarget, minHeight: touchTarget, alignItems: 'center', justifyContent: 'center' }}>
        {right ?? null}
      </View>
    </View>
  );
}
