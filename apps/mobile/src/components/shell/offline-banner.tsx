import { spacing, touchTarget, type ThemeTokens } from '@medsight/shared';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { useCopy } from '@/i18n/use-copy';

export function OfflineBanner({
  tokens,
  onRetry,
}: {
  tokens: ThemeTokens;
  onRetry: () => void;
}) {
  const { t } = useCopy();
  return (
    <View
      accessibilityRole="alert"
      style={{
        backgroundColor: tokens.warningBg,
        paddingHorizontal: spacing.lg,
        paddingVertical: spacing.sm,
        gap: spacing.sm,
        borderBottomWidth: 1,
        borderBottomColor: tokens.border,
      }}
    >
      <AppText tokens={tokens} size="sm" style={{ color: tokens.warningText }}>
        {t('offlineBanner')}
      </AppText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('retryNow')}
        onPress={onRetry}
        style={{
          minHeight: touchTarget,
          minWidth: touchTarget,
          alignSelf: 'flex-start',
          justifyContent: 'center',
        }}
      >
        <AppText tokens={tokens} weight="semibold" tone="accent">
          {t('retryNow')}
        </AppText>
      </Pressable>
    </View>
  );
}
