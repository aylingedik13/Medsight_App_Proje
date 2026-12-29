import { spacing, touchTarget, type ThemeTokens } from '@medsight/shared';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { AppBackButton } from '@/components/ui/app-back-button';
import { AppText } from '@/components/ui/app-text';

export function ScreenHeader({
  tokens,
  title,
  right,
  onBack,
}: {
  tokens: ThemeTokens;
  title: string;
  right?: ReactNode;
  onBack?: () => void;
}) {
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
      <AppBackButton tokens={tokens} onPress={onBack} />
      <AppText tokens={tokens} size="lg" weight="bold" accessibilityRole="header" style={{ flex: 1, textAlign: 'center' }}>
        {title}
      </AppText>
      <View style={{ minWidth: touchTarget, minHeight: touchTarget, alignItems: 'center', justifyContent: 'center' }}>
        {right ?? null}
      </View>
    </View>
  );
}
