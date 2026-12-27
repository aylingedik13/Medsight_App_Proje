import { radius, touchTarget, type ThemeTokens } from '@medsight/shared';
import { useRef } from 'react';
import { Pressable, type StyleProp, type ViewStyle } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { useCopy } from '@/i18n/use-copy';

type Props = {
  tokens: ThemeTokens;
  label: string;
  onPress: () => void | Promise<void>;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
  loading?: boolean;
};

export function AppButton({
  tokens,
  label,
  onPress,
  variant = 'primary',
  accessibilityLabel,
  style,
  disabled = false,
  loading = false,
}: Props) {
  const { t } = useCopy();
  const locked = useRef(false);
  const blocked = disabled || loading;
  const backgroundColor =
    variant === 'primary'
      ? tokens.accentFill
      : variant === 'danger'
        ? tokens.dangerFill
        : variant === 'secondary'
          ? tokens.surface
          : 'transparent';
  const borderColor =
    variant === 'ghost' ? 'transparent' : variant === 'secondary' ? tokens.outlineBorder : backgroundColor;
  const textTone = variant === 'primary' || variant === 'danger' ? 'fill' : variant === 'ghost' ? 'accent' : 'outline';
  const shown = loading ? t('buttonLoading') : label;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: blocked, busy: loading }}
      disabled={blocked}
      onPress={() => {
        if (blocked || locked.current) return;
        locked.current = true;
        void Promise.resolve(onPress()).finally(() => {
          setTimeout(() => {
            locked.current = false;
          }, 400);
        });
      }}
      style={({ pressed }) => [
        {
          minHeight: touchTarget,
          minWidth: touchTarget,
          maxWidth: '100%',
          paddingHorizontal: 16,
          paddingVertical: 10,
          borderRadius: radius.pill,
          borderWidth: 1,
          borderColor,
          backgroundColor,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: blocked ? 0.48 : pressed ? 0.72 : 1,
        },
        style,
      ]}
    >
      <AppText
        tokens={tokens}
        tone={variant === 'danger' ? 'fill' : textTone}
        weight="semibold"
        style={variant === 'danger' ? { color: tokens.dangerFillText } : undefined}
      >
        {shown}
      </AppText>
    </Pressable>
  );
}
