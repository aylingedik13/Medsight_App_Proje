import {
  poolAuditListSchema,
  poolMineResponseSchema,
  poolReviewQueueSchema,
  publicProfileSchema,
  radius,
  spacing,
  touchTarget,
  type PoolAuditList,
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
type AuditBody = PoolAuditList;

export function PoolScreen({ tokens }: { tokens: ThemeTokens }) {
  const { t } = useCopy();
  const setRoute = useAppStore((state) => state.setRoute);
  const connection = useAppStore((state) => state.connection);
  const [status, setStatus] = useState<'loading' | 'ready' | 'empty' | 'error' | 'offline'>('loading');
  const [reviewOnWeb, setReviewOnWeb] = useState(false);
  const [needsTwoFactor, setNeedsTwoFactor] = useState(false);
  const [mine, setMine] = useState<MineBody | null>(null);
  const [queue, setQueue] = useState<QueueBody | null>(null);
  const [audit, setAudit] = useState<AuditBody | null>(null);
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ id: string; decision: 'onayli' | 'reddedildi' } | null>(null);

  const load = useCallback(async () => {
    if (connection === 'offline') {
      setStatus('offline');
      return;
    }
    setStatus('loading');
    try {
      const meResponse = await apiFetch('/me');
      const meParsed = meResponse.ok ? publicProfileSchema.safeParse(await meResponse.json()) : null;
      const canReview =
        Platform.OS === 'web' &&
        meParsed?.success === true &&
        meParsed.data.role === 'admin' &&
        meParsed.data.totpEnabled;
      setReviewOnWeb(canReview);
      setNeedsTwoFactor(
        Platform.OS === 'web' && meParsed?.success === true && meParsed.data.role === 'admin' && !meParsed.data.totpEnabled,
      );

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

      if (canReview) {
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
        const auditResponse = await apiFetch('/sigi/pool/audit');
        if (!auditResponse.ok) {
          setStatus('error');
          return;
        }
        const auditParsed = poolAuditListSchema.safeParse(await auditResponse.json());
        if (!auditParsed.success) {
          setStatus('error');
          return;
        }
        setQueue(queueParsed.data);
        setAudit(auditParsed.data);
        setStatus(queueParsed.data.records.length === 0 ? 'empty' : 'ready');
        return;
      }

      setQueue(null);
      setAudit(null);
      setStatus(mineBody.records.length === 0 ? 'empty' : 'ready');
    } catch {
      setStatus('error');
    }
  }, [connection]);

  useEffect(() => {
    void Promise.resolve().then(() => load());
  }, [load]);

  async function decide(id: string, decision: 'onayli' | 'reddedildi') {
    const trimmed = reason.trim();
    if (!trimmed) {
      setMessage(t('poolReasonHint'));
      return;
    }
    const response = await apiFetch('/sigi/pool/review', {
      method: 'POST',
      body: JSON.stringify({ schema_version: 1, recordId: id, decision, reason: trimmed }),
    });
    setConfirm(null);
    if (!response.ok) {
      setMessage(t('errorBody'));
      return;
    }
    setReason('');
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
        {needsTwoFactor ? (
          <AppText tokens={tokens} size="sm">
            {t('poolTwoFactorRequired')}
          </AppText>
        ) : null}
        {mine ? (
          <AppText tokens={tokens}>
            {mine.pending} {t('poolPending')} · {mine.approved} {t('poolApproved')} · {mine.rejected} {t('poolRejected')}
          </AppText>
        ) : null}
        {reviewOnWeb ? (
          <TextInput
            accessibilityLabel={t('poolReason')}
            value={reason}
            onChangeText={setReason}
            placeholder={t('poolReasonHint')}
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
        ) : null}
        {status === 'empty' ? (
          <AppText tokens={tokens} tone="muted">
            {reviewOnWeb ? t('poolReviewHint') : t('poolEmpty')}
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
              {statusLabel(record.status, t)}
              {reviewOnWeb ? ` · ${originLabel(record.origin, t)}` : ''}
            </AppText>
            {record.reviewNote ? (
              <AppText tokens={tokens} size="sm" tone="muted">
                {t('poolReason')}: {record.reviewNote}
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
        {reviewOnWeb ? (
          <View style={{ gap: spacing.sm }}>
            <AppText tokens={tokens} weight="semibold">
              {t('poolAuditTitle')}
            </AppText>
            {(audit?.events.length ?? 0) === 0 ? (
              <AppText tokens={tokens} tone="muted">
                {t('poolAuditEmpty')}
              </AppText>
            ) : (
              audit?.events.map((event) => (
                <AppText key={event.id} tokens={tokens} size="sm">
                  {event.action} · {event.detail}
                </AppText>
              ))
            )}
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
  t: (
    key: 'poolOriginChat' | 'poolOriginShare' | 'poolOriginAdmin' | 'poolOriginSeed' | 'poolOriginContribution',
  ) => string,
): string {
  if (origin === 'chat') return t('poolOriginChat');
  if (origin === 'share') return t('poolOriginShare');
  if (origin === 'admin') return t('poolOriginAdmin');
  if (origin === 'contribution') return t('poolOriginContribution');
  return t('poolOriginSeed');
}
