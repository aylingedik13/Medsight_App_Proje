import { radius, spacing, type ThemeTokens } from '@medsight/shared';
import { View } from 'react-native';

import { AppText } from '@/components/ui/app-text';

export function Pill({
  tokens,
  label,
  tone = 'muted',
}: {
  tokens: ThemeTokens;
  label: string;
  tone?: 'accent' | 'warning' | 'muted';
}) {
  const backgroundColor =
    tone === 'accent' ? tokens.badgeBg : tone === 'warning' ? tokens.warningBg : tokens.surfaceMuted;
  const color = tone === 'accent' ? tokens.badgeText : tone === 'warning' ? tokens.warningText : tokens.text;
  return (
    <View
      style={{
        borderRadius: radius.pill,
        paddingHorizontal: spacing.sm,
        paddingVertical: spacing.xs,
        backgroundColor,
      }}
    >
      <AppText tokens={tokens} size="sm" weight="semibold" style={{ color }}>
        {label}
      </AppText>
    </View>
  );
}
