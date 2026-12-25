import { radius, touchTarget, type ThemeTokens } from '@medsight/shared';
import { Pressable, type StyleProp, type ViewStyle } from 'react-native';

import { AppText } from '@/components/ui/app-text';

type Props = {
  tokens: ThemeTokens;
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost';
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

export function AppButton({
  tokens,
  label,
  onPress,
  variant = 'primary',
  accessibilityLabel,
  style,
}: Props) {
  const backgroundColor =
    variant === 'primary' ? tokens.accent : variant === 'secondary' ? tokens.surface : 'transparent';
  const borderColor = variant === 'ghost' ? 'transparent' : tokens.border;
  const textTone = variant === 'primary' ? 'inverse' : variant === 'ghost' ? 'accent' : 'text';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={onPress}
      style={[
        {
          minHeight: touchTarget,
          minWidth: touchTarget,
          paddingHorizontal: 16,
          paddingVertical: 10,
          borderRadius: radius.md,
          borderWidth: 1,
          borderColor,
          backgroundColor,
          alignItems: 'center',
          justifyContent: 'center',
        },
        style,
      ]}
    >
      <AppText tokens={tokens} tone={textTone} weight="semibold">
        {label}
      </AppText>
    </Pressable>
  );
}
