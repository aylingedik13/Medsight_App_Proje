import { spacing, type MessageKey, type ThemeTokens } from '@medsight/shared';
import { View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { ScreenState } from '@/components/ui/screen-state';
import { useCopy } from '@/i18n/use-copy';
import { useAppStore } from '@/state/app-store';

export function PlaceholderScreen({
  tokens,
  titleKey,
}: {
  tokens: ThemeTokens;
  titleKey: MessageKey;
}) {
  const { t } = useCopy();
  const status = useAppStore((state) => state.screenStatus);
  const setScreenStatus = useAppStore((state) => state.setScreenStatus);

  if (status !== 'ready') {
    return <ScreenState tokens={tokens} status={status} onRetry={() => setScreenStatus('ready')} />;
  }

  return (
    <View style={{ flex: 1, padding: spacing.lg, gap: spacing.md }}>
      <AppText tokens={tokens} size="lg" weight="bold" accessibilityRole="header">
        {t(titleKey)}
      </AppText>
      <AppText tokens={tokens} tone="muted">
        {titleKey === 'catalogs' ? t('catalogsHint') : t('laterPhase')}
      </AppText>
      <AppText tokens={tokens} size="sm" weight="semibold">
        {t('educationWarning')}
      </AppText>
      <ScreenState tokens={tokens} status="empty" />
    </View>
  );
}
