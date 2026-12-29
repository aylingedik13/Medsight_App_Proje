import { spacing, type MessageKey, type ThemeTokens } from '@medsight/shared';
import { View } from 'react-native';

import { AppButton } from '@/components/ui/app-button';
import { AppText } from '@/components/ui/app-text';
import { useCopy } from '@/i18n/use-copy';

const bannerKey = {
  offline: 'offlineBanner',
  vault: 'vaultIssueBanner',
  sync: 'syncIssueBanner',
  session: 'sessionIssueBanner',
} as const satisfies Record<string, MessageKey>;

export function OfflineBanner({
  tokens,
  kind,
  onRetry,
}: {
  tokens: ThemeTokens;
  kind: keyof typeof bannerKey;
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
        {t(bannerKey[kind])}
      </AppText>
      <AppButton tokens={tokens} variant="secondary" label={t('retryNow')} onPress={onRetry} />
    </View>
  );
}
