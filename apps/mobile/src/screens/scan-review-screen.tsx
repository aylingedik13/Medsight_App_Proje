import { radius, spacing, touchTarget, type OpportunityScanCandidate, type ThemeTokens } from '@medsight/shared';
import { useCallback, useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, View } from 'react-native';

import { apiFetch } from '@/auth/session';
import { AppButton } from '@/components/ui/app-button';
import { AppText } from '@/components/ui/app-text';
import { ScreenState } from '@/components/ui/screen-state';
import { useCopy } from '@/i18n/use-copy';
import { useAppStore } from '@/state/app-store';

export function ScanReviewScreen({ tokens }: { tokens: ThemeTokens }) {
  const { t } = useCopy();
  const setRoute = useAppStore((state) => state.setRoute);
  const connection = useAppStore((state) => state.connection);
  const [status, setStatus] = useState<'loading' | 'ready' | 'empty' | 'error' | 'offline'>('loading');
  const [allowed, setAllowed] = useState(false);
  const [items, setItems] = useState<OpportunityScanCandidate[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ id: string; decision: 'approve' | 'reject' } | null>(null);
  const [busy, setBusy] = useState(false);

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
    try {
      const response = await apiFetch('/admin/opportunity-scan/run', { method: 'POST' });
      if (!response.ok) {
        setMessage(t('errorBody'));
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
    try {
      const response = await apiFetch(`/admin/opportunity-scan/candidates/${id}/review`, {
        method: 'POST',
        body: JSON.stringify({ schema_version: 1, decision }),
      });
      setConfirm(null);
      if (!response.ok) {
        setMessage(t('errorBody'));
        return;
      }
      await load();
    } finally {
      setBusy(false);
    }
  }

  if (status !== 'ready' && status !== 'empty') {
    return (
      <View style={{ flex: 1, backgroundColor: tokens.bg }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.md, minHeight: touchTarget }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('back')}
            onPress={() => setRoute('profile')}
            style={{ minWidth: touchTarget, minHeight: touchTarget, justifyContent: 'center' }}
          >
            <AppText tokens={tokens}>←</AppText>
          </Pressable>
          <AppText tokens={tokens} weight="bold" size="lg" accessibilityRole="header">
            {t('scanReviewTitle')}
          </AppText>
        </View>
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
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.md, minHeight: touchTarget }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('back')}
          onPress={() => setRoute('profile')}
          style={{ minWidth: touchTarget, minHeight: touchTarget, justifyContent: 'center' }}
        >
          <AppText tokens={tokens}>←</AppText>
        </Pressable>
        <AppText tokens={tokens} weight="bold" size="lg" accessibilityRole="header">
          {t('scanReviewTitle')}
        </AppText>
      </View>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}>
        <AppText tokens={tokens} size="sm">
          {t('scanReviewHint')}
        </AppText>
        {allowed ? (
          <AppButton tokens={tokens} label={t('scanReviewRun')} loading={busy} onPress={() => void runScan()} />
        ) : null}
        {message ? <AppText tokens={tokens}>{message}</AppText> : null}
        {status === 'empty' ? (
          <>
            <ScreenState tokens={tokens} status="empty" onRetry={() => void load()} />
            <AppText tokens={tokens} tone="muted">
              {t('scanReviewEmpty')}
            </AppText>
          </>
        ) : null}
        {items.map((item) => (
          <View
            key={item.id}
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
              {item.title}
            </AppText>
            <AppText tokens={tokens} size="sm" tone="muted">
              {item.sourceName} · {item.status}
            </AppText>
            {item.reasons.length > 0 ? (
              <AppText tokens={tokens} size="sm">
                {t('scanReviewReason')}: {item.reasons.join(', ')}
              </AppText>
            ) : null}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
              <AppButton tokens={tokens} label={t('scanReviewApprove')} onPress={() => setConfirm({ id: item.id, decision: 'approve' })} />
              <AppButton
                tokens={tokens}
                variant="secondary"
                label={t('scanReviewReject')}
                onPress={() => setConfirm({ id: item.id, decision: 'reject' })}
              />
            </View>
          </View>
        ))}
        {confirm ? (
          <View style={{ gap: spacing.sm, backgroundColor: tokens.warningBg, borderRadius: radius.lg, padding: spacing.md }}>
            <AppText tokens={tokens}>
              {confirm.decision === 'approve' ? t('scanReviewApproveConfirm') : t('scanReviewRejectConfirm')}
            </AppText>
            <AppButton
              tokens={tokens}
              label={confirm.decision === 'approve' ? t('scanReviewApprove') : t('scanReviewReject')}
              loading={busy}
              onPress={() => void decide(confirm.id, confirm.decision)}
            />
            <AppButton tokens={tokens} variant="secondary" label={t('cancel')} onPress={() => setConfirm(null)} />
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}
