import {
  groupModelNotes,
  parseModelNote,
  radius,
  spacing,
  touchTarget,
  type NoteTag,
  type ThemeTokens,
  type VaultNote,
} from '@medsight/shared';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, TextInput, View } from 'react-native';

import { apiFetch } from '@/auth/session';
import { recordDevError } from '@/state/dev-error';
import { AppButton } from '@/components/ui/app-button';
import { AppText } from '@/components/ui/app-text';
import { Glyph } from '@/components/ui/glyph';
import { useCopy } from '@/i18n/use-copy';
import { UploadScreen } from '@/screens/upload-screen';
import { useAppStore } from '@/state/app-store';
import { getNotesVault } from '@/vault/runtime';
import { disableScreenshotGuard, enableScreenshotGuard } from '@/vault/screenshot';
import { syncNotesVault } from '@/vault/sync';
import { isNotesSyncError, isSessionAuthError } from '@/vault/sync-errors';
import { VaultKeyLossError } from '@/vault/crypto-key';

const tagKey: Record<NoteTag, 'tagShift' | 'tagEncrypted' | 'tagLesson' | 'tagSigiSummary' | 'tagModelSketch'> = {
  shift: 'tagShift',
  encrypted: 'tagEncrypted',
  lesson: 'tagLesson',
  sigiSummary: 'tagSigiSummary',
  modelSketch: 'tagModelSketch',
};

export function NotesScreen({ tokens }: { tokens: ThemeTokens }) {
  const { t } = useCopy();
  const setRoute = useAppStore((state) => state.setRoute);
  const openPlantCell = useAppStore((state) => state.openPlantCell);
  const connection = useAppStore((state) => state.connection);
  const setStatusBanner = useAppStore((state) => state.setStatusBanner);
  const [notes, setNotes] = useState<VaultNote[]>([]);
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [paste, setPaste] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const lastPin = useRef(false);
  const [showUpload, setShowUpload] = useState(false);
  const [locked, setLocked] = useState(false);
  const [dueCount, setDueCount] = useState(0);
  const [reminderEnabled, setReminderEnabled] = useState(true);
  const [studyCards, setStudyCards] = useState<Array<{ id: string; prompt: string; answer: string }>>([]);
  const [openStudyCard, setOpenStudyCard] = useState<string | null>(null);
  const [sketchOnly, setSketchOnly] = useState(false);
  const [groupByModel, setGroupByModel] = useState(false);
  const mounted = useRef(true);
  const loadSeq = useRef(0);

  const load = useCallback(async () => {
    const seq = loadSeq.current + 1;
    loadSeq.current = seq;
    try {
      const vault = await getNotesVault();
      const next = await vault.list(query);
      if (!mounted.current || seq !== loadSeq.current) return;
      setNotes(next);
      setLocked(false);
    } catch (error) {
      if (!mounted.current || seq !== loadSeq.current) return;
      if (error instanceof VaultKeyLossError) {
        setLocked(true);
        setNotes([]);
        return;
      }
      recordDevError('vault_open', error);
      setMessage(t('vaultLocked'));
    }
  }, [query, t]);

  const loadStudy = useCallback(async () => {
    if (connection === 'offline') return;
    try {
      const response = await apiFetch('/study/review-today');
      if (!response.ok) return;
      const body: unknown = await response.json();
      if (!body || typeof body !== 'object') return;
      const review = body as {
        dueCount?: number;
        reminderEnabled?: boolean;
        cards?: Array<{ id: string; prompt: string; answer: string }>;
      };
      if (!mounted.current) return;
      setDueCount(review.dueCount ?? 0);
      setReminderEnabled(review.reminderEnabled ?? true);
      setStudyCards(review.cards ?? []);
    } catch (error) {
      recordDevError('study_load', error);
      if (mounted.current) setDueCount(0);
    }
  }, [connection]);

  async function refreshStudy() {
    if (connection === 'offline') return;
    try {
      const response = await apiFetch('/study/review-today');
      if (!response.ok) return;
      const body: unknown = await response.json();
      if (!body || typeof body !== 'object') return;
      const review = body as {
        dueCount?: number;
        reminderEnabled?: boolean;
        cards?: Array<{ id: string; prompt: string; answer: string }>;
      };
      setDueCount(review.dueCount ?? 0);
      setReminderEnabled(review.reminderEnabled ?? true);
      setStudyCards(review.cards ?? []);
    } catch (error) {
      recordDevError('study_load', error);
      setDueCount(0);
    }
  }

  useEffect(() => {
    mounted.current = true;
    void enableScreenshotGuard();
    void Promise.resolve().then(() => {
      void load();
      void loadStudy();
    });
    return () => {
      mounted.current = false;
      void disableScreenshotGuard();
    };
  }, [load, loadStudy]);

  const visible = useMemo(
    () => (sketchOnly ? notes.filter((note) => note.tags.includes('modelSketch')) : notes),
    [notes, sketchOnly],
  );
  const pinned = useMemo(() => visible.filter((note) => note.pinned), [visible]);
  const rest = useMemo(() => visible.filter((note) => !note.pinned), [visible]);
  const grouped = useMemo(() => {
    const parsed = rest
      .map((note) => {
        const body = parseModelNote(note.body);
        return body ? { ...body, vault: note } : null;
      })
      .filter((note): note is NonNullable<typeof note> => note !== null);
    return groupModelNotes(parsed);
  }, [rest]);

  async function savePaste(pin: boolean) {
    const body = paste.trim();
    lastPin.current = pin;
    setSaveFailed(false);
    if (!body) {
      setMessage(t('notesEmpty'));
      return;
    }
    try {
      const vault = await getNotesVault();
      await vault.upsert({
        body,
        pinned: pin,
        tags: pin ? ['shift', 'encrypted'] : ['lesson'],
      });
      setPaste('');
      if (connection === 'offline') {
        setMessage(t('draftKept'));
      } else {
        try {
          const synced = await syncNotesVault();
          if (synced.conflicts > 0) {
            setMessage(t('conflictKept'));
          } else {
            setMessage(null);
          }
          setStatusBanner('none');
        } catch (error) {
          recordDevError(isSessionAuthError(error) ? 'session' : isNotesSyncError(error) ? 'notes_sync' : 'vault_open', error);
          await vault.saveDraft(body);
          setStatusBanner(isSessionAuthError(error) ? 'session' : isNotesSyncError(error) ? 'sync' : 'vault');
          setMessage(isSessionAuthError(error) ? t('sessionIssueBanner') : isNotesSyncError(error) ? t('syncIssueBanner') : t('draftKept'));
        }
      }
      await load();
    } catch (error) {
      recordDevError('vault_open', error);
      if (error instanceof VaultKeyLossError) {
        setLocked(true);
        setMessage(t('vaultLocked'));
        return;
      }
      setSaveFailed(true);
      setMessage(t('notesSaveFailed'));
    }
  }

  async function sendReadyDrafts() {
    const vault = await getNotesVault();
    const drafts = await vault.listDrafts();
    for (const draft of drafts.filter((item) => item.readyToSend || connection === 'online')) {
      await vault.upsert({ body: draft.body });
    }
    try {
      await syncNotesVault();
      setStatusBanner('none');
      setMessage(t('draftReady'));
      await load();
    } catch (error) {
      recordDevError(isSessionAuthError(error) ? 'session' : 'notes_sync', error);
      setStatusBanner(isSessionAuthError(error) ? 'session' : 'sync');
      setMessage(t('draftKept'));
    }
  }

  async function quizNote(note: VaultNote) {
    try {
      const response = await apiFetch('/study/quiz', {
        method: 'POST',
        body: JSON.stringify({ schema_version: 1, noteText: note.body }),
      });
      if (!response.ok) {
        setMessage(t('studyFailed'));
        return;
      }
      await refreshStudy();
    } catch (error) {
      recordDevError('study_quiz', error);
      setMessage(t('studyFailed'));
    }
  }

  if (showUpload) {
    return <UploadScreen tokens={tokens} />;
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
          {t('notesTitle')}
        </AppText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('notesSearch')}
          onPress={() => setSearchOpen((open) => !open)}
          style={{ minWidth: touchTarget, minHeight: touchTarget, alignItems: 'center', justifyContent: 'center' }}
        >
          <Glyph name="search" tokens={tokens} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 96 }}>
        <AppText tokens={tokens} size="sm" weight="semibold">
          {t('educationWarning')}
        </AppText>
        {reminderEnabled && dueCount > 0 ? (
          <View
            style={{
              backgroundColor: tokens.accentSoft,
              borderRadius: radius.lg,
              padding: spacing.md,
              gap: spacing.sm,
            }}
          >
            <AppText tokens={tokens} weight="semibold">
              {t('studyDueToday')}: {dueCount}
            </AppText>
            <AppButton
              tokens={tokens}
              variant="secondary"
              label={t('studyReminderOff')}
              onPress={() => {
                void apiFetch('/study/reminder', {
                  method: 'POST',
                  body: JSON.stringify({ schema_version: 1, enabled: false }),
                }).then(() => {
                  if (mounted.current) setReminderEnabled(false);
                });
              }}
            />
          </View>
        ) : null}
        {!reminderEnabled ? (
          <AppButton
            tokens={tokens}
            variant="ghost"
            label={t('studyReminderOn')}
            onPress={() => {
              void apiFetch('/study/reminder', {
                method: 'POST',
                body: JSON.stringify({ schema_version: 1, enabled: true }),
              }).then(() => {
                if (!mounted.current) return;
                setReminderEnabled(true);
                void loadStudy();
              });
            }}
          />
        ) : null}
        {studyCards.map((card) => (
          <View
            key={card.id}
            style={{
              backgroundColor: tokens.surface,
              borderRadius: radius.lg,
              padding: spacing.md,
              gap: spacing.sm,
              borderWidth: 1,
              borderColor: tokens.border,
            }}
          >
            <AppText tokens={tokens} weight="semibold">
              {card.prompt}
            </AppText>
            {openStudyCard === card.id ? <AppText tokens={tokens}>{card.answer}</AppText> : null}
            <AppButton
              tokens={tokens}
              variant="secondary"
              label={openStudyCard === card.id ? t('studyHideAnswer') : t('studyShowAnswer')}
              onPress={() => setOpenStudyCard((current) => (current === card.id ? null : card.id))}
            />
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <AppButton
                tokens={tokens}
                label={t('studyRemembered')}
                onPress={() => {
                  void apiFetch(`/study/cards/${card.id}/review`, {
                    method: 'POST',
                    body: JSON.stringify({ schema_version: 1, remembered: true }),
                  }).then(() => loadStudy());
                }}
              />
              <AppButton
                tokens={tokens}
                variant="secondary"
                label={t('studyForgot')}
                onPress={() => {
                  void apiFetch(`/study/cards/${card.id}/review`, {
                    method: 'POST',
                    body: JSON.stringify({ schema_version: 1, remembered: false }),
                  }).then(() => loadStudy());
                }}
              />
            </View>
          </View>
        ))}
        <View
          style={{
            backgroundColor: tokens.badgeBg,
            borderRadius: radius.pill,
            paddingHorizontal: spacing.md,
            minHeight: touchTarget,
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.sm,
          }}
        >
          <AppText tokens={tokens} style={{ color: tokens.badgeText }}>
            🔒
          </AppText>
          <AppText tokens={tokens} size="sm" weight="semibold" style={{ color: tokens.badgeText }}>
            {Platform.OS === 'web' ? t('vaultWebBanner') : t('vaultBanner')}
          </AppText>
        </View>
        {Platform.OS !== 'web' ? (
          <AppText tokens={tokens} size="xs" tone="muted">
            {t('screenshotBlocked')}
          </AppText>
        ) : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          <AppButton
            tokens={tokens}
            variant={sketchOnly ? 'secondary' : 'primary'}
            label={t('sketchFilterAll')}
            onPress={() => setSketchOnly(false)}
          />
          <AppButton
            tokens={tokens}
            variant={sketchOnly ? 'primary' : 'secondary'}
            label={t('sketchNotesTab')}
            onPress={() => setSketchOnly(true)}
          />
          {sketchOnly ? (
            <AppButton
              tokens={tokens}
              variant={groupByModel ? 'primary' : 'secondary'}
              label={t('sketchGroupByModel')}
              onPress={() => setGroupByModel((value) => !value)}
            />
          ) : null}
        </View>
        {searchOpen ? (
          <TextInput
            accessibilityLabel={t('notesSearch')}
            value={query}
            onChangeText={setQuery}
            placeholder={t('notesSearch')}
            placeholderTextColor={tokens.muted}
            style={{
              minHeight: touchTarget,
              borderWidth: 1,
              borderColor: tokens.border,
              borderRadius: radius.md,
              paddingHorizontal: spacing.md,
              color: tokens.text,
              backgroundColor: tokens.surface,
            }}
          />
        ) : null}
        {locked ? (
          <AppText tokens={tokens} tone="danger">
            {t('vaultLocked')}
          </AppText>
        ) : null}
        <View
          style={{
            backgroundColor: tokens.surface,
            borderRadius: radius.lg,
            borderWidth: 1,
            borderColor: tokens.border,
            padding: spacing.md,
            gap: spacing.sm,
          }}
        >
          <TextInput
            accessibilityLabel={t('quickPastePlaceholder')}
            value={paste}
            onChangeText={setPaste}
            placeholder={t('quickPastePlaceholder')}
            placeholderTextColor={tokens.muted}
            multiline
            style={{
              minHeight: 88,
              color: tokens.text,
              textAlignVertical: 'top',
            }}
          />
          <AppText tokens={tokens} size="sm" tone="muted">
            {t('notesEnterHint')}
          </AppText>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, justifyContent: 'flex-end' }}>
            <AppButton tokens={tokens} variant="secondary" label={t('addNote')} onPress={() => void savePaste(false)} />
            <AppButton
              tokens={tokens}
              label={t('pinNote')}
              onPress={() => void savePaste(true)}
              style={{ borderRadius: radius.pill, minWidth: 96 }}
            />
          </View>
        </View>
        {message ? (
          <AppText tokens={tokens} accessibilityLiveRegion="polite">
            {message}
          </AppText>
        ) : null}
        {saveFailed ? (
          <AppButton tokens={tokens} variant="secondary" label={t('retry')} onPress={() => void savePaste(lastPin.current)} />
        ) : null}
        {connection === 'online' ? (
          <AppButton tokens={tokens} variant="secondary" label={t('sendDraft')} onPress={() => void sendReadyDrafts()} />
        ) : null}
        <AppText tokens={tokens} weight="bold">
          {t('pinnedNotes')}
        </AppText>
        {pinned.length === 0 ? (
          <AppText tokens={tokens} tone="muted">
            {t('emptyNotes')}
          </AppText>
        ) : (
          pinned.map((note) => (
            <NoteCard key={note.id} tokens={tokens} note={note} onQuiz={() => void quizNote(note)} />
          ))
        )}
        <AppText tokens={tokens} weight="bold">
          {t('allNotes')}
        </AppText>
        {sketchOnly && groupByModel
          ? Object.entries(grouped).map(([modelId, items]) => (
              <View key={modelId} style={{ gap: spacing.sm }}>
                <AppText tokens={tokens} weight="semibold">
                  {items[0]?.modelName ?? modelId}
                </AppText>
                {items.map((item) => (
                  <NoteCard
                    key={item.vault.id}
                    tokens={tokens}
                    note={item.vault}
                    onQuiz={() => void quizNote(item.vault)}
                    onOpenSketch={() => openPlantCell(item.vault.id)}
                  />
                ))}
              </View>
            ))
          : rest.map((note) => (
              <NoteCard
                key={note.id}
                tokens={tokens}
                note={note}
                onQuiz={() => void quizNote(note)}
                onOpenSketch={note.tags.includes('modelSketch') ? () => openPlantCell(note.id) : undefined}
              />
            ))}
        <AppButton tokens={tokens} variant="ghost" label={t('uploadFile')} onPress={() => setShowUpload(true)} />
      </ScrollView>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('newNote')}
        onPress={() => void savePaste(false)}
        style={{
          position: 'absolute',
          right: spacing.lg,
          bottom: spacing.lg,
          width: 56,
          height: 56,
          borderRadius: 28,
          backgroundColor: tokens.accentFill,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <AppText tokens={tokens} size="xl" weight="bold" tone="fill">
          +
        </AppText>
      </Pressable>
    </View>
  );
}

function NoteCard({
  tokens,
  note,
  onQuiz,
  onOpenSketch,
}: {
  tokens: ThemeTokens;
  note: VaultNote;
  onQuiz: () => void;
  onOpenSketch?: () => void;
}) {
  const { t } = useCopy();
  const sketch = parseModelNote(note.body);
  const preview = sketch
    ? sketch.text || sketch.modelName
    : (note.body.split(/\r?\n/).find((line) => line.trim().length > 0) ?? t('notePreviewFallback'));
  return (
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
      <AppText tokens={tokens} weight="bold">
        {note.title || t('untitledNote')}
      </AppText>
      <AppText tokens={tokens} tone="muted" size="sm">
        {preview}
      </AppText>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {note.tags.map((tag) => (
          <View
            key={tag}
            style={{
              backgroundColor: tag === 'shift' ? tokens.badgeBg : tokens.surfaceMuted,
              borderRadius: radius.pill,
              paddingHorizontal: spacing.md,
              minHeight: 28,
              justifyContent: 'center',
            }}
          >
            <AppText tokens={tokens} size="xs" weight="semibold" style={{ color: tag === 'shift' ? tokens.badgeText : tokens.text }}>
              {t(tagKey[tag])}
            </AppText>
          </View>
        ))}
      </View>
      {onOpenSketch ? (
        <AppButton tokens={tokens} label={t('plantCellOpen')} onPress={onOpenSketch} />
      ) : (
        <AppButton tokens={tokens} variant="secondary" label={t('studyQuiz')} onPress={onQuiz} />
      )}
    </View>
  );
}
