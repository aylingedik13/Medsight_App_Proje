import { radius, spacing, usesSplitStudyLayout, type ThemeTokens } from '@medsight/shared';
import { ScrollView, View, useWindowDimensions } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { ScreenState } from '@/components/ui/screen-state';
import { useCopy } from '@/i18n/use-copy';
import { useAppStore } from '@/state/app-store';

export function StudyScreen({ tokens, kind }: { tokens: ThemeTokens; kind: 'notes' | 'scene' }) {
  const { t } = useCopy();
  const { width } = useWindowDimensions();
  const status = useAppStore((state) => state.screenStatus);
  const setScreenStatus = useAppStore((state) => state.setScreenStatus);
  const split = usesSplitStudyLayout(width);

  if (status !== 'ready') {
    return <ScreenState tokens={tokens} status={status} onRetry={() => setScreenStatus('ready')} />;
  }

  const notes = (
    <View
      style={{
        flex: 1,
        backgroundColor: tokens.surface,
        borderRadius: radius.lg,
        padding: spacing.lg,
        gap: spacing.sm,
        minHeight: 220,
      }}
    >
      <AppText tokens={tokens} weight="bold">
        {t('studyNotes')}
      </AppText>
      <AppText tokens={tokens} tone="muted">
        {t('laterPhase')}
      </AppText>
    </View>
  );

  const scene = (
    <View
      style={{
        flex: 1,
        backgroundColor: tokens.cardMedia,
        borderRadius: radius.lg,
        padding: spacing.lg,
        gap: spacing.sm,
        minHeight: 220,
      }}
    >
      <AppText tokens={tokens} weight="bold" style={{ color: tokens.sensitiveText }}>
        {t('studyScene')}
      </AppText>
      <AppText tokens={tokens} size="sm" style={{ color: tokens.sensitiveText }}>
        {t('laterPhase')}
      </AppText>
    </View>
  );

  return (
    <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}>
      <AppText tokens={tokens} size="lg" weight="bold" accessibilityRole="header">
        {kind === 'notes' ? t('lectureNotes') : t('lesson3d')}
      </AppText>
      {split ? (
        <>
          <AppText tokens={tokens} tone="muted" size="sm">
            {t('splitHint')}
          </AppText>
          <View style={{ flexDirection: 'row', gap: spacing.md }}>
            {notes}
            {scene}
          </View>
        </>
      ) : kind === 'notes' ? (
        notes
      ) : (
        scene
      )}
    </ScrollView>
  );
}
