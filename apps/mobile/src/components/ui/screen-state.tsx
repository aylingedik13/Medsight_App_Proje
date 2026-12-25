import { spacing, type ThemeTokens } from '@medsight/shared';
import { View } from 'react-native';

import { AppButton } from '@/components/ui/app-button';
import { AppText } from '@/components/ui/app-text';
import { useCopy } from '@/i18n/use-copy';
import type { ScreenStatus } from '@/state/app-store';

type Props = {
  tokens: ThemeTokens;
  status: Exclude<ScreenStatus, 'ready'>;
  onRetry?: () => void;
};

export function ScreenState({ tokens, status, onRetry }: Props) {
  const { t } = useCopy();
  const title =
    status === 'loading'
      ? t('loading')
      : status === 'empty'
        ? t('emptyTitle')
        : status === 'offline'
          ? t('offlineTitle')
          : t('errorTitle');
  const body =
    status === 'loading'
      ? t('loading')
      : status === 'empty'
        ? t('emptyBody')
        : status === 'offline'
          ? t('offlineBody')
          : t('errorBody');

  return (
    <View
      accessibilityRole="summary"
      style={{
        flex: 1,
        padding: spacing.xl,
        gap: spacing.md,
        justifyContent: 'center',
      }}
    >
      <AppText tokens={tokens} size="lg" weight="semibold" accessibilityRole="header">
        {title}
      </AppText>
      <AppText tokens={tokens} tone="muted">
        {body}
      </AppText>
      {(status === 'error' || status === 'offline') && onRetry ? (
        <AppButton tokens={tokens} label={status === 'offline' ? t('retryNow') : t('retry')} onPress={onRetry} />
      ) : null}
    </View>
  );
}
