import { radius, spacing, type ThemeTokens } from '@medsight/shared';
import { View } from 'react-native';

import { AppButton } from '@/components/ui/app-button';
import { AppText } from '@/components/ui/app-text';
import { useCopy } from '@/i18n/use-copy';
import type { ScreenStatus } from '@/state/app-store';

type Props = {
  tokens: ThemeTokens;
  status: Exclude<ScreenStatus, 'ready'>;
  onRetry?: () => void;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
};

export function ScreenState({ tokens, status, onRetry, emptyActionLabel, onEmptyAction }: Props) {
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
      {status === 'loading' ? (
        <View accessibilityLabel={t('loading')} style={{ gap: spacing.sm }}>
          <AppText tokens={tokens} size="lg" weight="semibold" accessibilityRole="header">
            {t('loading')}
          </AppText>
          {['80%', '64%', '72%'].map((width) => (
            <View
              key={width}
              style={{
                height: 16,
                width,
                borderRadius: radius.sm,
                backgroundColor: tokens.surfaceMuted,
              }}
            />
          ))}
        </View>
      ) : (
        <>
          <AppText tokens={tokens} size="lg" weight="semibold" accessibilityRole="header">
            {title}
          </AppText>
          <AppText tokens={tokens} tone="muted">
            {body}
          </AppText>
        </>
      )}
      {(status === 'error' || status === 'offline') && onRetry ? (
        <AppButton tokens={tokens} label={t('retry')} onPress={onRetry} />
      ) : null}
      {status === 'empty' && onEmptyAction ? (
        <AppButton tokens={tokens} variant="secondary" label={emptyActionLabel ?? t('emptyAction')} onPress={onEmptyAction} />
      ) : null}
    </View>
  );
}
