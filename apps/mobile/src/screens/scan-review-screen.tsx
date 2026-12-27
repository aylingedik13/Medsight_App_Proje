import {
  formatLocaleDate,
  radius,
  spacing,
  touchTarget,
  type MessageKey,
  type OpportunityScanCandidate,
  type OpportunityScanKind,
  type ThemeTokens,
} from '@medsight/shared';
import { useCallback, useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, View } from 'react-native';

import { apiFetch } from '@/auth/session';
import { AppButton } from '@/components/ui/app-button';
import { AppText } from '@/components/ui/app-text';
import { Pill } from '@/components/ui/pill';
import { ScreenState } from '@/components/ui/screen-state';
import { useCopy } from '@/i18n/use-copy';
import { useAppStore } from '@/state/app-store';

const kindKey: Record<OpportunityScanKind, MessageKey> = {
  burs: 'oppKindBurs',
  staj: 'oppKindStaj',
  konferans: 'oppKindKonferans',
  hackathon: 'oppKindHackathon',
  hibe: 'oppKindHibe',
  degisim: 'oppKindDegisim',
  kurs: 'oppKindKurs',
  girisim: 'oppKindGirisim',
  bulusma: 'oppKindBulusma',
};

function statusLabel(status: OpportunityScanCandidate['status'], t: (key: MessageKey) => string): string {
  if (status === 'blocked') return t('scanReviewStatusBlocked');
  if (status === 'approved') return t('scanReviewStatusApproved');
  if (status === 'rejected') return t('scanReviewStatusRejected');
  return t('scanReviewStatusPending');
}

function statusTone(status: OpportunityScanCandidate['status']): 'accent' | 'warning' | 'muted' {
  if (status === 'blocked' || status === 'rejected') return 'warning';
  if (status === 'approved') return 'accent';
  return 'muted';
}

function shortReason(reason: string, t: (key: MessageKey) => string): string {
  const text = reason.toLocaleLowerCase('tr');
  if (text.includes('para') || text.includes('ücret') || text.includes('ucret') || text.includes('paid')) {
    return t('scanReviewReasonFee');
  }
  if (
    text.includes('predatory') ||
    text.includes('supheli') ||
    text.includes('şüpheli') ||
    text.includes('kongre') ||
    text.includes('acele') ||
    text.includes('publication')
  ) {
    return t('scanReviewReasonSuspicious');
  }
  if (text.includes('resmi') || text.includes('resmî') || text.includes('official')) {
    return t('scanReviewReasonUnofficial');
  }
  if (text.includes('son tarih') || text.includes('deadline')) return t('scanReviewReasonDeadline');
  if (text.includes('https')) return t('scanReviewReasonHttps');
  if (text.includes('sponsor')) return t('scanReviewReasonSponsored');
  if (text.includes('geçmiş') || text.includes('gecmis') || text.includes('expired')) return t('scanReviewReasonExpired');
  return reason;
}

function feeLabel(
  fee: OpportunityScanCandidate['feeStatus'],
  t: (key: MessageKey) => string,
): string {
  if (fee === 'free') return t('oppFeeFree');
  if (fee === 'paid') return t('oppFeePaid');
  return t('oppFeeUnknown');
}

async function readError(response: Response, fallback: string): Promise<string> {
  try {
    const body: unknown = await response.json();
    if (body && typeof body === 'object' && 'error' in body && typeof body.error === 'string' && body.error.trim()) {
      return body.error;
    }
  } catch {
    return fallback;
  }
  return fallback;
}

export function ScanReviewScreen({ tokens }: { tokens: ThemeTokens }) {
  const { t, locale } = useCopy();
  const setRoute = useAppStore((state) => state.setRoute);
  const connection = useAppStore((state) => state.connection);
  const [status, setStatus] = useState<'loading' | 'ready' | 'empty' | 'error' | 'offline'>('loading');
  const [allowed, setAllowed] = useState(false);
  const [items, setItems] = useState<OpportunityScanCandidate[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ id: string; decision: 'approve' | 'reject' } | null>(null);
  const [busy, setBusy] = useState(false);
  const [actingId, setActingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (connection === 'offline') {
      setStatus('offline');
      return;
    }
    setStatus('loading');
    try {
      const meResponse = await apiFetch('/me');
      const me = meResponse.ok ? ((await meResponse.json()) as { role?: string; totpEnabled?: boolean }) : null;
      const canReview = Platform.OS === 'web' && me?.role === 'admin' && me.totpEnabled === true;
      setAllowed(canReview);
      if (!canReview) {
        setItems([]);
        setStatus('error');
        setMessage(Platform.OS === 'web' ? t('scanReviewNeedAdmin') : t('scanReviewWebOnly'));
        return;
      }
      const response = await apiFetch('/admin/opportunity-scan/candidates');
      if (!response.ok) {
        setStatus('error');
        setMessage(t('scanReviewNeedAdmin'));
        return;
      }
      const body = (await response.json()) as { items?: OpportunityScanCandidate[] };
      const nextItems = body.items ?? [];
      setItems(nextItems);
      setStatus(nextItems.length === 0 ? 'empty' : 'ready');
    } catch {
      setStatus('error');
    }
  }, [connection, t]);

  useEffect(() => {
    void load();
  }, [load]);

  async function runScan() {
    setBusy(true);
    setMessage(null);
    try {
      const response = await apiFetch('/admin/opportunity-scan/run', { method: 'POST' });
      if (!response.ok) {
        setMessage(await readError(response, t('errorBody')));
        return;
      }
      setMessage(t('scanReviewRan'));
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function decide(id: string, decision: 'approve' | 'reject') {
    setBusy(true);
    setActingId(id);
    setMessage(null);
    try {
      const response = await apiFetch(`/admin/opportunity-scan/candidates/${id}/review`, {
        method: 'POST',
        body: JSON.stringify({ schema_version: 1, decision }),
      });
      if (!response.ok) {
        setMessage(await readError(response, t('errorBody')));
        return;
      }
      setConfirm(null);
      setItems((current) => current.filter((item) => item.id !== id));
      setStatus(items.filter((item) => item.id !== id).length === 0 ? 'empty' : 'ready');
      setMessage(decision === 'approve' ? t('scanReviewApproved') : t('scanReviewRejected'));
    } catch {
      setMessage(t('offlineBody'));
    } finally {
      setBusy(false);
      setActingId(null);
    }
  }

  const header = (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.md, minHeight: touchTarget }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('back')}
        onPress={() => setRoute('profile')}
        style={{ minWidth: touchTarget, minHeight: touchTarget, justifyContent: 'center' }}
      >
        <AppText tokens={tokens}>←</AppText>
      </Pressable>
      <AppText tokens={tokens} weight="bold" size="lg" accessibilityRole="header" style={{ flex: 1 }}>
        {t('scanReviewTitle')}
      </AppText>
    </View>
  );

  if (status !== 'ready' && status !== 'empty') {
    return (
      <View style={{ flex: 1, backgroundColor: tokens.bg }}>
        {header}
        <ScreenState tokens={tokens} status={status} onRetry={() => void load()} />
        {message ? (
          <AppText tokens={tokens} style={{ padding: spacing.lg }}>
            {message}
          </AppText>
        ) : null}
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: tokens.bg }}>
      {header}
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl }}>
        <AppText tokens={tokens} size="sm">
          {t('scanReviewHint')}
        </AppText>
        {allowed ? (
          <AppButton tokens={tokens} label={t('scanReviewRun')} loading={busy && !actingId} onPress={() => void runScan()} />
        ) : null}
        <AppText tokens={tokens} weight="semibold">
          {t('scanReviewPending')}: {items.length}
        </AppText>
        {message ? <AppText tokens={tokens}>{message}</AppText> : null}
        {status === 'empty' ? (
          <>
            <ScreenState tokens={tokens} status="empty" onRetry={() => void load()} />
            <AppText tokens={tokens} tone="muted">
              {t('scanReviewEmpty')}
            </AppText>
          </>
        ) : null}
        {items.map((item) => {
          const blocked = item.status === 'blocked';
          const confirming = confirm?.id === item.id;
          const acting = actingId === item.id;
          const reasons = [...new Set(item.reasons.map((reason) => shortReason(reason, t)))];
          const kind = item.kind ? t(kindKey[item.kind]) : t('scanReviewKindNews');
          const dateValue = item.deadlineAt ?? item.publishedAt;
          return (
            <View
              key={item.id}
              style={{
                width: '100%',
                backgroundColor: tokens.surface,
                borderRadius: radius.lg,
                padding: spacing.md,
                gap: spacing.sm,
                borderWidth: 1,
                borderColor: tokens.border,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm }}>
                <AppText tokens={tokens} weight="semibold" style={{ flex: 1 }}>
                  {item.title}
                </AppText>
                <Pill tokens={tokens} label={statusLabel(item.status, t)} tone={statusTone(item.status)} />
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                <Pill tokens={tokens} label={kind} />
              </View>
              <AppText tokens={tokens} size="sm" tone="muted">
                {item.sourceName}
              </AppText>
              <AppText tokens={tokens} size="sm">
                {t('oppDate')}: {formatLocaleDate(dateValue, locale)}
              </AppText>
              <AppText tokens={tokens} size="sm">
                {t('oppFee')}: {feeLabel(item.feeStatus, t)}
              </AppText>
              {reasons.length > 0 ? (
                <AppText tokens={tokens} size="sm">
                  {reasons.join(' · ')}
                </AppText>
              ) : null}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                {blocked ? null : (
                  <AppButton
                    tokens={tokens}
                    label={t('scanReviewApprove')}
                    disabled={busy}
                    onPress={() => setConfirm({ id: item.id, decision: 'approve' })}
                    style={{ flexGrow: 1, flexBasis: 120 }}
                  />
                )}
                <AppButton
                  tokens={tokens}
                  variant="danger"
                  label={t('scanReviewReject')}
                  disabled={busy}
                  onPress={() => setConfirm({ id: item.id, decision: 'reject' })}
                  style={{ flexGrow: 1, flexBasis: 120 }}
                />
              </View>
              {confirming ? (
                <View
                  style={{
                    gap: spacing.sm,
                    backgroundColor: tokens.warningBg,
                    borderRadius: radius.md,
                    padding: spacing.md,
                  }}
                >
                  <AppText tokens={tokens} style={{ color: tokens.warningText }}>
                    {confirm.decision === 'approve' ? t('scanReviewApproveConfirm') : t('scanReviewRejectConfirm')}
                  </AppText>
                  {acting ? (
                    <AppText tokens={tokens} style={{ color: tokens.warningText }}>
                      {t('loading')}
                    </AppText>
                  ) : null}
                  <AppButton
                    tokens={tokens}
                    variant={confirm.decision === 'reject' ? 'danger' : 'primary'}
                    label={confirm.decision === 'approve' ? t('scanReviewApprove') : t('scanReviewReject')}
                    loading={acting}
                    disabled={busy}
                    onPress={() => void decide(item.id, confirm.decision)}
                  />
                  <AppButton
                    tokens={tokens}
                    variant="secondary"
                    label={t('cancel')}
                    disabled={busy}
                    onPress={() => setConfirm(null)}
                  />
                </View>
              ) : null}
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}
