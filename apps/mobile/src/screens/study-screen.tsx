import { radius, spacing, usesSplitStudyLayout, type ThemeTokens } from '@medsight/shared';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';

import { apiFetch } from '@/auth/session';
import { AppButton } from '@/components/ui/app-button';
import { AppText } from '@/components/ui/app-text';
import { ScreenState } from '@/components/ui/screen-state';
import { useCopy } from '@/i18n/use-copy';
import { useAppStore } from '@/state/app-store';
import { getNotesVault } from '@/vault/runtime';

type SummaryCache = {
  items?: Array<{ text: string }>;
  concepts?: string[];
};

export function StudyScreen({ tokens, kind }: { tokens: ThemeTokens; kind: 'notes' | 'scene' }) {
  const { t } = useCopy();
  const { width } = useWindowDimensions();
  const status = useAppStore((state) => state.screenStatus);
  const setScreenStatus = useAppStore((state) => state.setScreenStatus);
  const connection = useAppStore((state) => state.connection);
  const split = usesSplitStudyLayout(width);
  const [cachedBody, setCachedBody] = useState<string | null>(null);
  const [quizMessage, setQuizMessage] = useState<string | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadCache() {
      const vault = await getNotesVault();
      if (connection === 'online') {
        await vault.cacheMaterial({
          schema_version: 1,
          id: kind === 'notes' ? 'lecture-sample' : 'summary-sample',
          kind: kind === 'notes' ? 'note' : 'summary',
          title: kind === 'notes' ? 'Ders notu' : 'Slayt özeti',
          body: kind === 'notes' ? 'Önceden açılmış ders notu önbelleği.' : 'Önceden açılmış slayt özeti.',
        });
      }
      const cached = await vault.readCache(kind === 'notes' ? 'lecture-sample' : 'summary-sample');
      if (!cancelled && mounted.current) {
        setCachedBody(cached?.body ?? null);
      }
    }
    void loadCache();
    return () => {
      cancelled = true;
    };
  }, [connection, kind]);

  async function quizFromScene() {
    setQuizMessage(null);
    if (connection === 'offline') {
      setQuizMessage(t('offlineBanner'));
      return;
    }
    try {
      const vault = await getNotesVault();
      const summaryCache = await vault.readCache('study-summary');
      let noteText = cachedBody ?? t('studySceneLater');
      let sceneMarkers = [t('studyScene')];
      if (summaryCache?.body) {
        try {
          const parsed = JSON.parse(summaryCache.body) as SummaryCache;
          const itemText = parsed.items?.map((item) => item.text).join(' ').trim();
          if (itemText) noteText = itemText;
          if (parsed.concepts && parsed.concepts.length > 0) {
            sceneMarkers = parsed.concepts;
          }
        } catch {
          noteText = cachedBody ?? t('studySceneLater');
        }
      }
      const response = await apiFetch('/study/quiz', {
        method: 'POST',
        body: JSON.stringify({
          schema_version: 1,
          noteText,
          sceneMarkers,
        }),
      });
      if (!mounted.current) return;
      if (!response.ok) {
        setQuizMessage(t('studyFailed'));
        return;
      }
      setQuizMessage(t('studyQuizDone'));
    } catch {
      if (mounted.current) setQuizMessage(t('studyFailed'));
    }
  }

  if (status !== 'ready' && status !== 'offline') {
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
        {cachedBody ?? t('laterPhase')}
      </AppText>
      {connection === 'offline' ? (
        <AppText tokens={tokens} size="sm" tone="muted">
          {t('readOnlyCache')}
        </AppText>
      ) : null}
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
        {t('studySceneLater')}
      </AppText>
      <AppButton tokens={tokens} label={t('studyQuiz')} onPress={() => void quizFromScene()} />
      {quizMessage ? (
        <AppText tokens={tokens} size="sm" style={{ color: tokens.sensitiveText }} accessibilityLiveRegion="polite">
          {quizMessage}
        </AppText>
      ) : null}
    </View>
  );

  return (
    <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}>
      <AppText tokens={tokens} size="lg" weight="bold" accessibilityRole="header">
        {kind === 'notes' ? t('lectureNotes') : t('lesson3d')}
      </AppText>
      <AppText tokens={tokens} size="sm" weight="semibold">
        {t('educationWarning')}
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
      {connection === 'offline' ? (
        <AppText tokens={tokens} size="sm" tone="muted">
          {t('readOnlyCache')}
        </AppText>
      ) : null}
    </ScrollView>
  );
}
