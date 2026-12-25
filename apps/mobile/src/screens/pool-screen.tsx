import {
  poolMineResponseSchema,
  poolReviewQueueSchema,
  radius,
  spacing,
  touchTarget,
  type PoolMineResponse,
  type PoolRecordView,
  type PoolReviewQueue,
  type ThemeTokens,
} from '@medsight/shared';
import { useCallback, useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, TextInput, View } from 'react-native';

import { apiFetch } from '@/auth/session';
import { AppButton } from '@/components/ui/app-button';
import { AppText } from '@/components/ui/app-text';
import { ScreenState } from '@/components/ui/screen-state';
import { useCopy } from '@/i18n/use-copy';
import { useAppStore } from '@/state/app-store';

type MineBody = PoolMineResponse;
type QueueBody = PoolReviewQueue;

export function PoolScreen({ tokens }: { tokens: ThemeTokens }) {
  const { t } = useCopy();
  const setRoute = useAppStore((state) => state.setRoute);
  const connection = useAppStore((state) => state.connection);
  const profile = useAppStore((state) => state.profile);
  const isAdmin = profile?.role === 'admin';
  const reviewOnWeb = Platform.OS === 'web' && isAdmin;
  const [status, setStatus] = useState<'loading' | 'ready' | 'empty' | 'error' | 'offline'>('loading');
  const [mine, setMine] = useState<MineBody | null>(null);
  const [queue, setQueue] = useState<QueueBody | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ id: string; decision: 'onayli' | 'reddedildi' } | null>(null);
  const [shareTitle, setShareTitle] = useState('');
  const [shareText, setShareText] = useState('');
  const [shareSource, setShareSource] = useState('');

  const load = useCallback(async () => {
    if (connection === 'offline') {
      setStatus('offline');
      return;
    }
    setStatus('loading');
    try {
      const mineResponse = await apiFetch('/sigi/pool/mine');
      if (!mineResponse.ok) {
        setStatus('error');
        return;
      }
      const mineParsed = poolMineResponseSchema.safeParse(await mineResponse.json());
      if (!mineParsed.success) {
        setStatus('error');
        return;
      }
      const mineBody = mineParsed.data;
      setMine(mineBody);
      if (reviewOnWeb) {
        const queueResponse = await apiFetch('/sigi/pool/review-queue');
        if (!queueResponse.ok) {
          setStatus('error');
          return;
        }
        const queueParsed = poolReviewQueueSchema.safeParse(await queueResponse.json());
        if (!queueParsed.success) {
          setStatus('error');
          return;
        }
        const queueBody = queueParsed.data;
        setQueue(queueBody);
        setStatus(queueBody.records.length === 0 && mineBody.records.length === 0 ? 'empty' : 'ready');
        return;
      }
      setStatus(mineBody.records.length === 0 ? 'empty' : 'ready');
    } catch {
      setStatus('error');
    }
  }, [connection, reviewOnWeb]);

  useEffect(() => {
    void load();
  }, [load]);

  async function decide(id: string, decision: 'onayli' | 'reddedildi') {
    const response = await apiFetch('/sigi/pool/review', {
      method: 'POST',
      body: JSON.stringify({ schema_version: 1, recordId: id, decision }),
    });
    setConfirm(null);
    if (!response.ok) {
      setMessage(t('errorBody'));
      return;
    }
    await load();
  }

  async function runQuality() {
    const response = await apiFetch('/sigi/pool/quality-check', { method: 'POST', body: JSON.stringify({}) });
    setMessage(response.ok ? t('poolQualityDone') : t('errorBody'));
    if (response.ok) await load();
  }

  async function refreshRefs() {
    const response = await apiFetch('/sigi/pool/refresh', { method: 'POST', body: JSON.stringify({}) });
    setMessage(response.ok ? t('poolRefreshDone') : t('errorBody'));
    if (response.ok) await load();
  }

  async function proposeFromShare() {
    const title = shareTitle.trim();
    const text = shareText.trim();
    const sourceUrl = shareSource.trim();
    if (!title || !text || !sourceUrl) return;
    const response = await apiFetch('/sigi/pool/from-share', {
      method: 'POST',
      body: JSON.stringify({
        schema_version: 1,
        title,
        text,
        sourceUrl,
        license: 'cc-by',
      }),
    });
    if (!response.ok) {
      setMessage(t('uploadBlocked'));
      return;
    }
    setShareTitle('');
    setShareText('');
    setShareSource('');
    setMessage(t('poolProposeSent'));
    await load();
  }

  if (status !== 'ready' && status !== 'empty') {
    return (
      <View style={{ flex: 1, backgroundColor: tokens.bg }}>
        <AppText tokens={tokens} weight="bold" size="lg" accessibilityRole="header">
          {reviewOnWeb ? t('poolReviewTitle') : t('poolTitle')}
        </AppText>
        <ScreenState tokens={tokens} status={status} onRetry={() => void load()} />
        <AppText tokens={tokens} size="sm" tone="muted">
          {t('educationWarning')}
        </AppText>
      </View>
    );
  }

  const records = reviewOnWeb ? (queue?.records ?? []) : (mine?.records ?? []);

  return (
    <View style={{ flex: 1, backgroundColor: tokens.bg }}>
      <View
        style={{
          minHeight: 56,
          paddingHorizontal: spacing.md,
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.sm,
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('back')}
          onPress={() => setRoute('profile')}
          style={{ minWidth: touchTarget, minHeight: touchTarget, justifyContent: 'center' }}
        >
          <AppText tokens={tokens}>←</AppText>
        </Pressable>
        <AppText tokens={tokens} weight="bold" size="lg" accessibilityRole="header">
          {reviewOnWeb ? t('poolReviewTitle') : t('poolTitle')}
        </AppText>
      </View>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}>
        <AppText tokens={tokens} size="sm">
          {reviewOnWeb ? t('poolReviewHint') : t('poolStatusHint')}
        </AppText>
        {!reviewOnWeb ? (
          <AppText tokens={tokens} size="sm" tone="muted">
            {t('poolReviewWebOnly')}
          </AppText>
        ) : null}
        {mine ? (
          <AppText tokens={tokens}>
            {mine.pending} {t('poolPending')} · {mine.approved} {t('poolApproved')} · {mine.rejected} {t('poolRejected')}
          </AppText>
        ) : null}
        {!reviewOnWeb ? (
          <View style={{ gap: spacing.sm }}>
            <AppText tokens={tokens} weight="semibold">
              {t('poolFromShare')}
            </AppText>
            <TextInput
              accessibilityLabel={t('poolProposeTitle')}
              value={shareTitle}
              onChangeText={setShareTitle}
              placeholder={t('poolProposeTitle')}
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
            <TextInput
              accessibilityLabel={t('poolProposeText')}
              value={shareText}
              onChangeText={setShareText}
              placeholder={t('poolProposeText')}
              placeholderTextColor={tokens.muted}
              multiline
              style={{
                minHeight: touchTarget * 2,
                borderWidth: 1,
                borderColor: tokens.border,
                borderRadius: radius.md,
                color: tokens.text,
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.sm,
              }}
            />
            <TextInput
              accessibilityLabel={t('sourceLabel')}
              value={shareSource}
              onChangeText={setShareSource}
              placeholder="https://"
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
            <AppButton tokens={tokens} variant="secondary" label={t('poolFromShare')} onPress={() => void proposeFromShare()} />
          </View>
        ) : null}
        {reviewOnWeb ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            <AppButton tokens={tokens} variant="secondary" label={t('poolRunQuality')} onPress={() => void runQuality()} />
            <AppButton tokens={tokens} variant="secondary" label={t('poolRefreshRefs')} onPress={() => void refreshRefs()} />
          </View>
        ) : null}
        {reviewOnWeb && queue && queue.contradictions.length > 0 ? (
          <AppText tokens={tokens} size="sm">
            {t('poolContradiction')}: {queue.contradictions.join(', ')}
          </AppText>
        ) : null}
        {reviewOnWeb && queue && queue.duplicates.length > 0 ? (
          <AppText tokens={tokens} size="sm">
            {t('poolDuplicate')}: {queue.duplicates.join(', ')}
          </AppText>
        ) : null}
        {status === 'empty' ? (
          <AppText tokens={tokens} tone="muted">
            {t('poolEmpty')}
          </AppText>
        ) : null}
        {records.map((record) => (
          <View
            key={record.id}
            style={{
              backgroundColor: tokens.surface,
              borderRadius: radius.lg,
              padding: spacing.md,
              gap: spacing.xs,
            }}
          >
            <AppText tokens={tokens} weight="semibold">
              {record.title}
            </AppText>
            <AppText tokens={tokens} size="sm">
              {statusLabel(record.status, t)} · {originLabel(record.origin, t)}
            </AppText>
            {record.flagged ? (
              <AppText tokens={tokens} size="sm">
                {t('poolFlagged')}: {record.qualityFlags.join(', ')}
              </AppText>
            ) : null}
            {reviewOnWeb ? <AppText tokens={tokens}>{record.excerpt}</AppText> : null}
            {reviewOnWeb && record.status === 'inceleme_bekliyor' ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                <AppButton
                  tokens={tokens}
                  label={t('poolApprove')}
                  onPress={() => setConfirm({ id: record.id, decision: 'onayli' })}
                />
                <AppButton
                  tokens={tokens}
                  variant="secondary"
                  label={t('poolReject')}
                  onPress={() => setConfirm({ id: record.id, decision: 'reddedildi' })}
                />
              </View>
            ) : null}
          </View>
        ))}
        {confirm ? (
          <View style={{ gap: spacing.sm, backgroundColor: tokens.warningBg, borderRadius: radius.lg, padding: spacing.md }}>
            <AppText tokens={tokens}>
              {confirm.decision === 'onayli' ? t('poolApproveConfirm') : t('poolRejectConfirm')}
            </AppText>
            <AppButton
              tokens={tokens}
              label={confirm.decision === 'onayli' ? t('poolApprove') : t('poolReject')}
              onPress={() => void decide(confirm.id, confirm.decision)}
            />
            <AppButton tokens={tokens} variant="secondary" label={t('cancel')} onPress={() => setConfirm(null)} />
          </View>
        ) : null}
        {message ? <AppText tokens={tokens}>{message}</AppText> : null}
        <AppText tokens={tokens} size="sm" tone="muted">
          {t('educationWarning')}
        </AppText>
      </ScrollView>
    </View>
  );
}

function statusLabel(
  status: PoolRecordView['status'],
  t: (key: 'poolPending' | 'poolApproved' | 'poolRejected') => string,
): string {
  if (status === 'onayli') return t('poolApproved');
  if (status === 'reddedildi') return t('poolRejected');
  return t('poolPending');
}

function originLabel(
  origin: PoolRecordView['origin'],
  t: (key: 'poolOriginChat' | 'poolOriginShare' | 'poolOriginAdmin' | 'poolOriginSeed') => string,
): string {
  if (origin === 'chat') return t('poolOriginChat');
  if (origin === 'share') return t('poolOriginShare');
  if (origin === 'admin') return t('poolOriginAdmin');
  return t('poolOriginSeed');
}

