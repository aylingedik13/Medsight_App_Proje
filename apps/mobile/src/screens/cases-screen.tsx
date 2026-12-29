import {
  caseDiscussionTags,
  radius,
  spacing,
  touchTarget,
  type CaseDiscussionTag,
  type ThemeTokens,
} from '@medsight/shared';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';

import { apiFetch } from '@/auth/session';
import { AppButton } from '@/components/ui/app-button';
import { AppText } from '@/components/ui/app-text';
import { ScreenState } from '@/components/ui/screen-state';
import { useCopy } from '@/i18n/use-copy';
import { useAppStore } from '@/state/app-store';
import { keepDraft, latestDraft } from '@/vault/drafts';

type CaseListItem = {
  id: string;
  title: string;
  summary: string;
  branch: string;
  version: number;
};

type SessionView = {
  id: string;
  caseId: string;
  caseVersion: number;
  title: string;
  summary: string;
  fictional: boolean;
  expertApproved: boolean;
  level: number;
  levelCount: number;
  step: number;
  stepCount: number;
  elapsedMs: number;
  completed: boolean;
  stars: number | null;
  accuracy: number | null;
  node: {
    id: string;
    kind: 'step' | 'outcome';
    prompt: string;
    findings: string[];
    concurrentPick: number | null;
    outcomeLabel: string | null;
    choices: Array<{ id: string; label: string }>;
  };
  samplePath: string[];
};

type CommentItem = { id: string; text: string; tag: CaseDiscussionTag };

type SummaryView = {
  empty: boolean;
  solvedCount: number;
  averageStars: number | null;
  averageAccuracy: number | null;
  topTopics: string[];
  repeatedNotes: string[];
  repeatedCards: string[];
};

const tagKey: Record<CaseDiscussionTag, 'caseTagBasic' | 'caseTagProcess' | 'caseTagAlt' | 'caseTagSource'> = {
  temel_bilim: 'caseTagBasic',
  surec_takip: 'caseTagProcess',
  alternatif_yaklasim: 'caseTagAlt',
  kaynak_literatur: 'caseTagSource',
};

function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const minutes = String(Math.floor(total / 60)).padStart(2, '0');
  const seconds = String(total % 60).padStart(2, '0');
  return `${minutes}:${seconds}`;
}

export function CasesScreen({ tokens }: { tokens: ThemeTokens }) {
  const { t } = useCopy();
  const connection = useAppStore((state) => state.connection);
  const authenticated = useAppStore((state) => state.authenticated);
  const [status, setStatus] = useState<'loading' | 'ready' | 'empty' | 'error' | 'offline'>('loading');
  const [items, setItems] = useState<CaseListItem[]>([]);
  const [resume, setResume] = useState<SessionView | null>(null);
  const [session, setSession] = useState<SessionView | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [summary, setSummary] = useState<SummaryView | null>(null);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [filter, setFilter] = useState<CaseDiscussionTag | 'all'>('all');
  const [draftTag, setDraftTag] = useState<CaseDiscussionTag | null>(null);
  const [draftText, setDraftText] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    void latestDraft('comment').then((body) => {
      if (mounted.current && body) setDraftText(body);
    });
    return () => {
      mounted.current = false;
    };
  }, []);

  async function loadList() {
    if (connection === 'offline') {
      setStatus('offline');
      return;
    }
    if (!authenticated) {
      setStatus('error');
      setMessage(t('caseNeedLogin'));
      return;
    }
    setStatus('loading');
    try {
      const [listRes, resumeRes, summaryRes] = await Promise.all([
        apiFetch('/cases'),
        apiFetch('/cases/resume'),
        apiFetch('/cases/summary'),
      ]);
      if (!listRes.ok) {
        setStatus('error');
        return;
      }
      const listBody = (await listRes.json()) as { items?: CaseListItem[] };
      const nextItems = listBody.items ?? [];
      if (!mounted.current) return;
      setItems(nextItems);
      if (resumeRes.ok) {
        const resumeBody = (await resumeRes.json()) as { session?: SessionView | null };
        setResume(resumeBody.session ?? null);
      }
      if (summaryRes.ok) {
        setSummary((await summaryRes.json()) as SummaryView);
      }
      setStatus(nextItems.length === 0 ? 'empty' : 'ready');
    } catch {
      if (mounted.current) setStatus('error');
    }
  }

  useEffect(() => {
    void Promise.resolve().then(() => loadList());
  }, [authenticated, connection]);

  async function openCase(caseId: string) {
    setMessage(null);
    const response = await apiFetch(`/cases/${caseId}/sessions`, { method: 'POST' });
    if (!response.ok) {
      setMessage(t('errorBody'));
      return;
    }
    const body = (await response.json()) as SessionView;
    setSession(body);
    setSelected([]);
    await loadComments(caseId, filter);
  }

  async function loadComments(caseId: string, tag: CaseDiscussionTag | 'all') {
    const query = tag === 'all' ? '' : `?tag=${tag}`;
    const response = await apiFetch(`/cases/${caseId}/comments${query}`);
    if (!response.ok) return;
    const body = (await response.json()) as { items?: CommentItem[] };
    if (mounted.current) setComments(body.items ?? []);
  }

  async function submitAnswer() {
    if (!session) return;
    const needed = session.node.concurrentPick ?? 1;
    if (selected.length !== needed) {
      setMessage(session.node.concurrentPick ? t('caseConcurrentHint') : t('caseAnswer'));
      return;
    }
    const response = await apiFetch(`/cases/sessions/${session.id}/answer`, {
      method: 'POST',
      body: JSON.stringify({ schema_version: 1, choiceIds: selected }),
    });
    if (!response.ok) {
      setMessage(t('errorBody'));
      return;
    }
    setSession((await response.json()) as SessionView);
    setSelected([]);
  }

  async function rate(stars: number) {
    if (!session) return;
    const response = await apiFetch(`/cases/sessions/${session.id}/rate`, {
      method: 'POST',
      body: JSON.stringify({ schema_version: 1, stars }),
    });
    if (response.ok) setSession((await response.json()) as SessionView);
  }

  async function sendComment() {
    if (!session) return;
    if (!draftTag) {
      setMessage(t('caseNeedTag'));
      return;
    }
    try {
      const response = await apiFetch(`/cases/${session.caseId}/comments`, {
        method: 'POST',
        body: JSON.stringify({ schema_version: 1, text: draftText, tag: draftTag }),
      });
      if (!response.ok) {
        await keepDraft('comment', draftText);
        setMessage(t('draftKept'));
        return;
      }
      setDraftText('');
      await loadComments(session.caseId, filter);
    } catch {
      await keepDraft('comment', draftText);
      setMessage(t('draftKept'));
    }
  }

  async function shareCase() {
    if (!session) return;
    const response = await apiFetch(`/cases/${session.caseId}/share`, {
      method: 'POST',
      body: JSON.stringify({ schema_version: 1, consent: true }),
    });
    setShareOpen(false);
    setMessage(response.ok ? t('caseShare') : t('errorBody'));
  }

  const progress = useMemo(() => {
    if (!session) return 0;
    return Math.min(1, session.step / session.stepCount);
  }, [session]);

  if (status !== 'ready' && !session) {
    return (
      <View style={{ flex: 1, backgroundColor: tokens.bg }}>
        <ScreenState tokens={tokens} status={status === 'loading' ? 'loading' : status} onRetry={() => void loadList()} />
        <AppText tokens={tokens} size="sm" weight="semibold" style={{ padding: spacing.lg }}>
          {t('educationWarning')}
        </AppText>
      </View>
    );
  }

  if (session) {
    return (
      <View style={{ flex: 1, backgroundColor: tokens.bg }}>
        <View
          style={{
            paddingHorizontal: spacing.lg,
            paddingVertical: spacing.md,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: spacing.sm,
          }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('caseBack')}
            onPress={() => {
              setSession(null);
              void loadList();
            }}
            style={{ minHeight: touchTarget, minWidth: touchTarget, justifyContent: 'center' }}
          >
            <AppText tokens={tokens} size="lg">
              ‹
            </AppText>
          </Pressable>
          <AppText tokens={tokens} size="lg" weight="bold" accessibilityRole="header">
            {t('casePlay')}
          </AppText>
          <View
            style={{
              backgroundColor: tokens.surfaceMuted,
              borderRadius: radius.pill,
              paddingHorizontal: spacing.md,
              minHeight: touchTarget,
              justifyContent: 'center',
            }}
          >
            <AppText tokens={tokens} size="sm" weight="semibold">
              {t('caseLevel')} {session.level} / {session.levelCount}
            </AppText>
          </View>
        </View>
        <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <AppText tokens={tokens} size="sm" tone="muted">
              {t('caseStep')} {session.step} / {session.stepCount}
            </AppText>
            <AppText tokens={tokens} size="sm" tone="muted" tabular>
              {t('caseTime')} {formatElapsed(session.elapsedMs)}
            </AppText>
          </View>
          <View style={{ height: 8, borderRadius: radius.pill, backgroundColor: tokens.surfaceMuted }}>
            <View
              style={{
                width: `${Math.round(progress * 100)}%`,
                height: 8,
                borderRadius: radius.pill,
                backgroundColor: tokens.accent,
              }}
            />
          </View>
          <View
            style={{
              backgroundColor: tokens.surface,
              borderRadius: radius.lg,
              padding: spacing.lg,
              gap: spacing.sm,
              borderWidth: 1,
              borderColor: tokens.border,
            }}
          >
            <View
              style={{
                alignSelf: 'flex-start',
                backgroundColor: tokens.badgeBg,
                borderRadius: radius.pill,
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.xs,
              }}
            >
              <AppText tokens={tokens} size="sm" weight="semibold" style={{ color: tokens.badgeText }}>
                {t('caseFictionalApproved')}
              </AppText>
            </View>
            <AppText tokens={tokens} size="lg" weight="bold">
              {session.title}
            </AppText>
            <AppText tokens={tokens} tone="muted">
              {session.summary}
            </AppText>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
              {session.node.findings.map((finding) => (
                <View
                  key={finding}
                  style={{
                    backgroundColor: tokens.surfaceMuted,
                    borderRadius: radius.pill,
                    paddingHorizontal: spacing.md,
                    paddingVertical: spacing.xs,
                  }}
                >
                  <AppText tokens={tokens} size="sm">
                    {finding}
                  </AppText>
                </View>
              ))}
            </View>
          </View>
          <AppText tokens={tokens} weight="semibold">
            {session.node.concurrentPick ? t('caseConcurrentHint') : session.node.prompt}
          </AppText>
          {session.node.kind === 'step'
            ? session.node.choices.map((choice) => {
                const on = selected.includes(choice.id);
                return (
                  <Pressable
                    key={choice.id}
                    accessibilityRole={session.node.concurrentPick ? 'checkbox' : 'radio'}
                    accessibilityState={{ checked: on, selected: on }}
                    accessibilityLabel={choice.label}
                    onPress={() => {
                      if (session.node.concurrentPick) {
                        setSelected((current) =>
                          current.includes(choice.id)
                            ? current.filter((id) => id !== choice.id)
                            : current.length < session.node.concurrentPick!
                              ? [...current, choice.id]
                              : current,
                        );
                      } else {
                        setSelected([choice.id]);
                      }
                    }}
                    style={{
                      minHeight: touchTarget,
                      borderRadius: radius.lg,
                      borderWidth: 1,
                      borderColor: on ? tokens.accentFill : tokens.border,
                      backgroundColor: on ? tokens.selectedBg : tokens.surface,
                      paddingHorizontal: spacing.md,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: spacing.md,
                    }}
                  >
                    <View
                      style={{
                        width: 22,
                        height: 22,
                        borderRadius: 6,
                        borderWidth: 1,
                        borderColor: on ? tokens.accentFill : tokens.muted,
                        backgroundColor: on ? tokens.accentFill : tokens.surface,
                      }}
                    />
                    <AppText tokens={tokens}>{choice.label}</AppText>
                  </Pressable>
                );
              })
            : (
              <View style={{ gap: spacing.sm }}>
                <AppText tokens={tokens} weight="semibold">
                  {t('caseCompleted')}
                </AppText>
                <AppText tokens={tokens}>
                  {t('caseAccuracy')}: {session.accuracy ?? 0}
                </AppText>
                <AppText tokens={tokens} weight="semibold">
                  {t('caseBoard')}
                </AppText>
                <AppText tokens={tokens} tone="muted">
                  {session.samplePath.join(' → ')}
                </AppText>
                <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
                  {[1, 2, 3, 4, 5].map((stars) => (
                    <AppButton
                      key={stars}
                      tokens={tokens}
                      variant={session.stars === stars ? 'primary' : 'secondary'}
                      label={`${t('caseStars')} ${stars}`}
                      onPress={() => void rate(stars)}
                    />
                  ))}
                </View>
                {shareOpen ? (
                  <View style={{ gap: spacing.sm }}>
                    <AppText tokens={tokens}>{t('caseShareConsent')}</AppText>
                    <AppButton tokens={tokens} label={t('caseShare')} onPress={() => void shareCase()} />
                  </View>
                ) : (
                  <AppButton tokens={tokens} variant="secondary" label={t('caseShare')} onPress={() => setShareOpen(true)} />
                )}
              </View>
            )}
          <AppText tokens={tokens} tone="muted">
            {t('caseDiscussion')} ({comments.length})
            {filter === 'all' ? '' : ` · ${t(tagKey[filter])}`}
          </AppText>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setFilter('all');
                void loadComments(session.caseId, 'all');
              }}
              style={{ minHeight: touchTarget, justifyContent: 'center' }}
            >
              <AppText tokens={tokens} tone={filter === 'all' ? 'accent' : 'muted'}>
                {t('caseFilterAll')}
              </AppText>
            </Pressable>
            {caseDiscussionTags.map((tag) => (
              <Pressable
                key={tag}
                accessibilityRole="button"
                onPress={() => {
                  setFilter(tag);
                  void loadComments(session.caseId, tag);
                }}
                style={{ minHeight: touchTarget, justifyContent: 'center' }}
              >
                <AppText tokens={tokens} tone={filter === tag ? 'accent' : 'muted'}>
                  {t(tagKey[tag])}
                </AppText>
              </Pressable>
            ))}
          </View>
          {comments.map((comment) => (
            <View
              key={comment.id}
              style={{
                backgroundColor: tokens.surface,
                borderRadius: radius.md,
                padding: spacing.md,
                gap: spacing.xs,
              }}
            >
              <AppText tokens={tokens} size="sm" tone="muted">
                {t(tagKey[comment.tag])}
              </AppText>
              <AppText tokens={tokens}>{comment.text}</AppText>
            </View>
          ))}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {caseDiscussionTags.map((tag) => (
              <Pressable
                key={`draft-${tag}`}
                accessibilityRole="button"
                accessibilityState={{ selected: draftTag === tag }}
                onPress={() => setDraftTag(tag)}
                style={{
                  minHeight: touchTarget,
                  paddingHorizontal: spacing.md,
                  borderRadius: radius.pill,
                  backgroundColor: draftTag === tag ? tokens.selectedBg : tokens.surface,
                  justifyContent: 'center',
                }}
              >
                <AppText tokens={tokens} size="sm">
                  {t(tagKey[tag])}
                </AppText>
              </Pressable>
            ))}
          </View>
          <TextInput
            accessibilityLabel={t('caseCommentHint')}
            value={draftText}
            onChangeText={setDraftText}
            placeholder={t('caseCommentHint')}
            placeholderTextColor={tokens.muted}
            style={{
              minHeight: touchTarget,
              borderWidth: 1,
              borderColor: tokens.border,
              borderRadius: radius.md,
              color: tokens.text,
              paddingHorizontal: spacing.md,
            }}
          />
          <AppButton tokens={tokens} variant="secondary" label={t('caseCommentSend')} onPress={() => void sendComment()} />
          {message ? (
            <AppText tokens={tokens} tone="danger">
              {message}
            </AppText>
          ) : null}
          <AppText tokens={tokens} size="sm" weight="semibold">
            {t('educationWarning')}
          </AppText>
        </ScrollView>
        {session.node.kind === 'step' ? (
          <View style={{ padding: spacing.lg }}>
            <AppButton tokens={tokens} label={t('caseAnswer')} onPress={() => void submitAnswer()} />
          </View>
        ) : null}
      </View>
    );
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: tokens.bg }} contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}>
      <AppText tokens={tokens} size="lg" weight="bold" accessibilityRole="header">
        {t('cases')}
      </AppText>
      <AppText tokens={tokens} size="sm" weight="semibold">
        {t('educationWarning')}
      </AppText>
      {resume ? (
        <AppButton tokens={tokens} label={t('caseResume')} onPress={() => void openCase(resume.caseId)} />
      ) : null}
      <View
        style={{
          backgroundColor: tokens.surface,
          borderRadius: radius.lg,
          padding: spacing.lg,
          gap: spacing.sm,
          borderWidth: 1,
          borderColor: tokens.border,
        }}
      >
        <AppText tokens={tokens} weight="semibold">
          {t('caseSummaryTitle')}
        </AppText>
        {!summary || summary.empty ? (
          <AppText tokens={tokens} tone="muted">
            {t('caseSummaryEmpty')}
          </AppText>
        ) : (
          <>
            <AppText tokens={tokens}>
              {t('caseSolved')}: {summary.solvedCount}
            </AppText>
            <AppText tokens={tokens}>
              {t('caseAvgStars')}: {summary.averageStars ?? '-'}
            </AppText>
            <AppText tokens={tokens}>
              {t('caseAvgAccuracy')}: {summary.averageAccuracy ?? '-'}
            </AppText>
            <AppText tokens={tokens}>
              {t('caseTopTopics')}: {summary.topTopics.join(', ') || '-'}
            </AppText>
            <AppText tokens={tokens}>
              {t('caseRepeatedNotes')}: {summary.repeatedNotes.join(', ') || '-'}
            </AppText>
            <AppText tokens={tokens}>
              {t('caseRepeatedCards')}: {summary.repeatedCards.join(', ') || '-'}
            </AppText>
          </>
        )}
      </View>
      {items.map((item) => (
        <Pressable
          key={item.id}
          accessibilityRole="button"
          accessibilityLabel={item.title}
          onPress={() => void openCase(item.id)}
          style={{
            backgroundColor: tokens.surface,
            borderRadius: radius.lg,
            padding: spacing.lg,
            gap: spacing.xs,
            borderWidth: 1,
            borderColor: tokens.border,
            minHeight: touchTarget,
          }}
        >
          <AppText tokens={tokens} weight="semibold">
            {item.title}
          </AppText>
          <AppText tokens={tokens} tone="muted">
            {item.summary}
          </AppText>
        </Pressable>
      ))}
    </ScrollView>
  );
}
