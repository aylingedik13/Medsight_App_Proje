import { typography, type ThemeTokens } from '@medsight/shared';
import { Text, type TextProps, type TextStyle } from 'react-native';

import { useAppStore } from '@/state/app-store';

type Props = TextProps & {
  tokens: ThemeTokens;
  tone?: 'text' | 'muted' | 'accent' | 'danger' | 'inverse' | 'fill' | 'outline';
  size?: keyof typeof typography.size;
  weight?: 'regular' | 'medium' | 'semibold' | 'bold';
  tabular?: boolean;
};

const weightMap = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
} as const;

export function AppText({
  tokens,
  tone = 'text',
  size = 'md',
  weight = 'regular',
  tabular = false,
  style,
  ...rest
}: Props) {
  const fontScale = useAppStore((state) => state.fontScale);
  const color =
    tone === 'muted'
      ? tokens.muted
      : tone === 'accent'
        ? tokens.accent
        : tone === 'danger'
          ? tokens.danger
          : tone === 'inverse'
            ? tokens.overlayText
            : tone === 'fill'
              ? tokens.accentFillText
              : tone === 'outline'
                ? tokens.outlineText
                : tokens.text;

  const textStyle: TextStyle = {
    color,
    fontFamily: 'IBMPlexSans-Regular',
    fontWeight: weightMap[weight],
    fontSize: typography.size[size] * fontScale,
    lineHeight: typography.lineHeight[size] * fontScale,
    ...(tabular ? { fontVariant: ['tabular-nums'] as TextStyle['fontVariant'] } : {}),
    flexShrink: 1,
  };

  return <Text allowFontScaling maxFontSizeMultiplier={3} style={[textStyle, style]} {...rest} />;
}
