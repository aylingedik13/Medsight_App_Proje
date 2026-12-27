import {
  radius,
  spacing,
  touchTarget,
  type StudyCard,
  type StudyItemKind,
  type StudySummary,
  type ThemeTokens,
} from '@medsight/shared';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { apiFetch } from '@/auth/session';
import { AppButton } from '@/components/ui/app-button';
import { AppText } from '@/components/ui/app-text';
import { Glyph } from '@/components/ui/glyph';
import { ScreenState } from '@/components/ui/screen-state';
import { useCopy } from '@/i18n/use-copy';
import { useAppStore } from '@/state/app-store';
import { pickLectureFile } from '@/upload/pick-document';
import { getNotesVault } from '@/vault/runtime';

type SummaryView = StudySummary & { id: string };

const kindKey: Record<StudyItemKind, 'studyKindCritical' | 'studyKindMechanism' | 'studyKindClinical'> = {
  kritik: 'studyKindCritical',
  mekanizma: 'studyKindMechanism',
  klinik_ipucu: 'studyKindClinical',
};

export function LectureNotesScreen({ tokens }: { tokens: ThemeTokens }) {
  const { t } = useCopy();
  const setRoute = useAppStore((state) => state.setRoute);
  const status = useAppStore((state) => state.screenStatus);
  const setScreenStatus = useAppStore((state) => state.setScreenStatus);
  const connection = useAppStore((state) => state.connection);
  const [summary, setSummary] = useState<SummaryView | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [jobId, setJobId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [openCard, setOpenCard] = useState<string | null>(null);
  const [termNote, setTermNote] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadLatest() {
      if (connection === 'offline') {
        const vault = await getNotesVault();
        const cached = await vault.readCache('study-summary');
        if (!cancelled && mounted.current && cached?.body) {
          try {
            setSummary(JSON.parse(cached.body) as SummaryView);
          } catch {
            setSummary(null);
          }
        }
        if (!cancelled && mounted.current) setLoading(false);
        return;
      }
      try {
        const response = await apiFetch('/study/summaries');
        if (!response.ok) {
          if (!cancelled && mounted.current) setLoading(false);
          return;
        }
        const body: unknown = await response.json();
        const list =
          body && typeof body === 'object' && 'summaries' in body && Array.isArray(body.summaries)
            ? (body.summaries as SummaryView[])
            : [];
        const latest = list.at(-1) ?? null;
        if (!cancelled && mounted.current) {
          setSummary(latest);
          if (latest) {
            const vault = await getNotesVault();
            await vault.cacheMaterial({
              schema_version: 1,
              id: 'study-summary',
              kind: 'summary',
              title: latest.title,
              body: JSON.stringify(latest),
            });
          }
        }
      } catch {
        if (!cancelled && mounted.current) setMessage(t('studyFailed'));
      } finally {
        if (!cancelled && mounted.current) setLoading(false);
      }
    }
    void loadLatest();
    return () => {
      cancelled = true;
    };
  }, [connection, t]);

  useEffect(() => {
    if (!jobId) return;
    let cancelled = false;
    const timer = setInterval(() => {
      void apiFetch(`/study/jobs/${jobId}`)
        .then(async (response) => {
          if (!response.ok || cancelled) return;
          const body: unknown = await response.json();
          if (!body || typeof body !== 'object' || !('status' in body)) return;
          const job = body as { status: string; summaryId?: string; reason?: string; error?: string };
          if (job.status === 'done' && job.summaryId) {
            const summaryResponse = await apiFetch(`/study/summaries/${job.summaryId}`);
            if (summaryResponse.ok) {
              const next = (await summaryResponse.json()) as SummaryView;
              if (!cancelled && mounted.current) {
                setSummary(next);
                setJobId(null);
                setBusy(false);
                setMessage(null);
              }
            }
          } else if (job.status === 'failed') {
            if (!cancelled && mounted.current) {
              setJobId(null);
              setBusy(false);
              setMessage(reasonMessage(job.reason, t));
            }
          } else if (job.status === 'cancelled') {
            if (!cancelled && mounted.current) {
              setJobId(null);
              setBusy(false);
              setMessage(t('studyCancelled'));
            }
          }
        })
        .catch(() => {
          if (!cancelled && mounted.current) setMessage(t('studyFailed'));
        });
    }, 250);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [jobId, t]);

  if (status !== 'ready' && status !== 'offline') {
    return <ScreenState tokens={tokens} status={status} onRetry={() => setScreenStatus('ready')} />;
  }

  async function upload() {
    setMessage(null);
    setTermNote(null);
    try {
      setBusy(true);
      const picked = await pickLectureFile();
      if (picked === 'denied') {
        setMessage(t('studyPermission'));
        setBusy(false);
        return;
      }
      if (picked === 'too_large') {
        setMessage(t('studyTooLarge'));
        setBusy(false);
        return;
      }
      if (picked === 'unsupported') {
        setMessage(t('studyFailed'));
        setBusy(false);
        return;
      }
      if (!picked) {
        setBusy(false);
        return;
      }
      const response = await apiFetch('/study/jobs', {
        method: 'POST',
        body: JSON.stringify({
          schema_version: 1,
          filename: picked.filename,
          mime: picked.mime,
          contentBase64: picked.contentBase64,
        }),
      });
      if (!response.ok) {
        setMessage(t('studyFailed'));
        setBusy(false);
        return;
      }
      const body = (await response.json()) as { id: string };
      setJobId(body.id);
    } catch {
      setBusy(false);
      setMessage(connection === 'offline' ? t('offlineBanner') : t('studyFailed'));
    }
  }

  async function cancelJob() {
    if (!jobId) return;
    await apiFetch(`/study/jobs/${jobId}/cancel`, { method: 'POST' });
  }

  async function saveNote() {
    if (!summary) return;
    const vault = await getNotesVault();
    await vault.upsert({
      title: `${summary.title} ${t('studySummaryTitle')}`,
      body: summary.items.map((item) => `${t(kindKey[item.kind])}: ${item.text} (${t('studyPage')} ${item.page})`).join('\n'),
      tags: ['lesson', 'sigiSummary'],
    });
    setMessage(t('studySaved'));
  }

  async function explainTerm(term: string) {
    if (!summary) return;
    const context = summary.items.map((item) => item.text).join(' ');
    const response = await apiFetch('/study/term', {
      method: 'POST',
      body: JSON.stringify({ schema_version: 1, term, context }),
    });
    if (!response.ok) {
      setTermNote(t('studyFailed'));
      return;
    }
    const body = (await response.json()) as { explanation: string; generalNote?: string; latinName?: string };
    const latin = body.latinName ? ` ${t('latinName')}: ${body.latinName}` : '';
    setTermNote(body.generalNote ? `${body.explanation} ${body.generalNote}${latin}` : `${body.explanation}${latin}`);
  }

  return (
    <View style={{ flex: 1, backgroundColor: tokens.bg }}>
      <View
        style={{
          minHeight: 56,
          paddingHorizontal: spacing.md,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('back')}
          onPress={() => setRoute('home')}
          style={{ minWidth: touchTarget, minHeight: touchTarget, justifyContent: 'center' }}
        >
          <Glyph name="back" tokens={tokens} />
        </Pressable>
        <AppText tokens={tokens} size="lg" weight="bold" accessibilityRole="header">
          {t('lectureNotes')}
        </AppText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('studyUpload')}
          onPress={() => void upload()}
          style={{ minWidth: touchTarget, minHeight: touchTarget, alignItems: 'center', justifyContent: 'center' }}
        >
          <AppText tokens={tokens} tone="accent" size="lg">
            ↑
          </AppText>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 96 }}>
        <AppText tokens={tokens} size="sm" weight="semibold">
          {t('educationWarning')}
        </AppText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('studyUpload')}
          onPress={() => void upload()}
          style={{
            minHeight: 72,
            borderWidth: 1,
            borderStyle: 'dashed',
            borderColor: tokens.border,
            borderRadius: radius.lg,
            backgroundColor: tokens.surface,
            alignItems: 'center',
            justifyContent: 'center',
            flexDirection: 'row',
            gap: spacing.sm,
          }}
        >
          <AppText tokens={tokens} tone="accent">
            ↑
          </AppText>
          <AppText tokens={tokens} weight="semibold" tone="accent">
            {t('studyUpload')}
          </AppText>
        </Pressable>

        {busy || jobId ? (
          <View style={{ gap: spacing.sm }}>
            <AppText tokens={tokens}>{t('studyProcessing')}</AppText>
            <AppButton tokens={tokens} variant="secondary" label={t('studyCancel')} onPress={() => void cancelJob()} />
          </View>
        ) : null}

        {loading ? <AppText tokens={tokens}>{t('loading')}</AppText> : null}
        {connection === 'offline' ? (
          <AppText tokens={tokens} size="sm" tone="muted">
            {t('readOnlyCache')}
          </AppText>
        ) : null}
        {message ? (
          <AppText tokens={tokens} accessibilityLiveRegion="polite">
            {message}
          </AppText>
        ) : null}

        {!loading && !summary && !busy ? (
          <AppText tokens={tokens} tone="muted">
            {t('studyEmpty')}
          </AppText>
        ) : null}

        {summary ? (
          <>
            <AppText tokens={tokens} size="lg" weight="bold">
              {summary.title} · {t('studySummaryTitle')}
            </AppText>
            <AppText tokens={tokens} size="sm" tone="muted">
              {summary.pageCount} {t('studyPages')} · {t('studyExamFocused')}
            </AppText>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
              {(['kritik', 'mekanizma', 'klinik_ipucu'] as const).map((kind) => (
                <KindChip key={kind} tokens={tokens} kind={kind} label={t(kindKey[kind])} />
              ))}
            </View>
            {summary.items.map((item) => (
              <View
                key={`${item.page}-${item.text}`}
                style={{
                  backgroundColor: tokens.surface,
                  borderRadius: radius.lg,
                  padding: spacing.md,
                  gap: spacing.sm,
                  borderWidth: 1,
                  borderColor: tokens.border,
                }}
              >
                <KindChip tokens={tokens} kind={item.kind} label={t(kindKey[item.kind])} />
                <AppText tokens={tokens}>{item.text}</AppText>
                <AppText tokens={tokens} size="sm" tone="muted">
                  {t('studyPage')} {item.page}
                </AppText>
              </View>
            ))}

            <AppText tokens={tokens} weight="bold">
              {t('studyCardsTitle')} ({summary.cards.length})
            </AppText>
            {summary.cards.map((card) => (
              <StudyCardView
                key={card.id}
                tokens={tokens}
                card={card}
                open={openCard === card.id}
                onToggle={() => setOpenCard((current) => (current === card.id ? null : card.id))}
                showLabel={t('studyShowAnswer')}
                hideLabel={t('studyHideAnswer')}
                questionLabel={card.format === 'kavram_tanim' ? t('studyConcept') : t('studyQuestion')}
              />
            ))}

            <AppText tokens={tokens} size="sm" tone="muted">
              {t('studyTermHint')}
            </AppText>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
              {summary.concepts.map((concept) => (
                <Pressable
                  key={concept}
                  accessibilityRole="button"
                  accessibilityLabel={concept}
                  onPress={() => void explainTerm(concept)}
                  style={{
                    minHeight: touchTarget,
                    paddingHorizontal: spacing.md,
                    borderRadius: radius.pill,
                    backgroundColor: tokens.surfaceMuted,
                    justifyContent: 'center',
                  }}
                >
                  <AppText tokens={tokens} size="sm">
                    {concept}
                  </AppText>
                </Pressable>
              ))}
            </View>
            {termNote ? <AppText tokens={tokens}>{termNote}</AppText> : null}
            {connection !== 'offline' ? (
              <AppButton tokens={tokens} variant="secondary" label={t('studySaveNote')} onPress={() => void saveNote()} />
            ) : null}
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

function KindChip({ tokens, kind, label }: { tokens: ThemeTokens; kind: StudyItemKind; label: string }) {
  const backgroundColor =
    kind === 'kritik' ? tokens.criticalBg : kind === 'klinik_ipucu' ? tokens.badgeBg : tokens.infoBg;
  return (
    <View
      style={{
        alignSelf: 'flex-start',
        backgroundColor,
        borderRadius: radius.pill,
        paddingHorizontal: spacing.md,
        minHeight: 28,
        justifyContent: 'center',
      }}
    >
      <AppText
        tokens={tokens}
        size="xs"
        weight="semibold"
        style={{
          color: kind === 'kritik' ? tokens.criticalText : kind === 'klinik_ipucu' ? tokens.badgeText : tokens.infoText,
        }}
      >
        {label}
      </AppText>
    </View>
  );
}

function StudyCardView({
  tokens,
  card,
  open,
  onToggle,
  showLabel,
  hideLabel,
  questionLabel,
}: {
  tokens: ThemeTokens;
  card: StudyCard;
  open: boolean;
  onToggle: () => void;
  showLabel: string;
  hideLabel: string;
  questionLabel: string;
}) {
  return (
    <View
      style={{
        backgroundColor: tokens.cardMedia,
        borderRadius: radius.lg,
        padding: spacing.lg,
        gap: spacing.md,
      }}
    >
      <AppText tokens={tokens} size="sm" style={{ color: tokens.sensitiveText }}>
        {questionLabel}
      </AppText>
      <AppText tokens={tokens} weight="semibold" style={{ color: tokens.sensitiveText }}>
        {card.prompt}
      </AppText>
      {open ? (
        <AppText tokens={tokens} style={{ color: tokens.sensitiveText }}>
          {card.answer}
        </AppText>
      ) : null}
      <AppButton tokens={tokens} variant="secondary" label={open ? hideLabel : showLabel} onPress={onToggle} />
    </View>
  );
}

function reasonMessage(
  reason: string | undefined,
  t: (key: 'studyEncrypted' | 'studyTooLarge' | 'studyEmptyText' | 'studyPii' | 'studyFailed') => string,
): string {
  if (reason === 'encrypted') return t('studyEncrypted');
  if (reason === 'too_large') return t('studyTooLarge');
  if (reason === 'empty_text') return t('studyEmptyText');
  if (reason === 'pii') return t('studyPii');
  return t('studyFailed');
}
