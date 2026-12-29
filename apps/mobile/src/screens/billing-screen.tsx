import {
  mockReceipt,
  PRO_PRODUCT_ID,
  radius,
  spacing,
  touchTarget,
  type BillingStatusView,
  type ThemeTokens,
} from '@medsight/shared';
import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, View } from 'react-native';

import { apiFetch } from '@/auth/session';
import { AppButton } from '@/components/ui/app-button';
import { AppText } from '@/components/ui/app-text';
import { useCopy } from '@/i18n/use-copy';
import { useAppStore } from '@/state/app-store';

function isBillingStatus(value: unknown): value is BillingStatusView {
  return Boolean(
    value &&
      typeof value === 'object' &&
      'plan' in value &&
      'status' in value &&
      'dailyLimit' in value &&
      'priceUsd' in value,
  );
}

function storeForPlatform(): 'apple' | 'google' | 'mock' {
  if (Platform.OS === 'ios') return 'apple';
  if (Platform.OS === 'android') return 'google';
  return 'mock';
}

export function BillingScreen({ tokens }: { tokens: ThemeTokens }) {
  const { t } = useCopy();
  const connection = useAppStore((state) => state.connection);
  const setRoute = useAppStore((state) => state.setRoute);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error' | 'offline'>('loading');
  const [billing, setBilling] = useState<BillingStatusView | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<'cancel' | 'refund' | null>(null);

  async function load() {
    setStatus('loading');
    try {
      const response = await apiFetch('/billing/status');
      if (!response.ok) {
        setStatus('error');
        return;
      }
      const body: unknown = await response.json();
      if (!isBillingStatus(body)) {
        setStatus('error');
        return;
      }
      setBilling(body);
      setStatus('ready');
    } catch {
      setStatus(connection === 'offline' ? 'offline' : 'error');
    }
  }

  useEffect(() => {
    void Promise.resolve().then(() => load());
  }, []);

  async function send(path: string, payload: Record<string, unknown>) {
    setMessage(null);
    try {
      const response = await apiFetch(path, { method: 'POST', body: JSON.stringify(payload) });
      const body: unknown = await response.json();
      if (!response.ok) {
        const error = body && typeof body === 'object' && 'error' in body && typeof body.error === 'string' ? body.error : t('errorBody');
        setMessage(error);
        return;
      }
      if (isBillingStatus(body)) {
        setBilling(body);
        setConfirm(null);
      }
    } catch {
      setStatus(connection === 'offline' ? 'offline' : 'error');
    }
  }

  if (status === 'loading' && !billing) {
    return (
      <View style={{ padding: spacing.lg }}>
        <AppText tokens={tokens}>{t('loading')}</AppText>
      </View>
    );
  }

  if (status === 'offline' && !billing) {
    return (
      <View style={{ padding: spacing.lg, gap: spacing.md }}>
        <AppText tokens={tokens}>{t('offlineTitle')}</AppText>
        <AppText tokens={tokens}>{t('offlineBody')}</AppText>
        <AppButton tokens={tokens} label={t('retry')} onPress={() => void load()} />
      </View>
    );
  }

  if (status === 'error' && !billing) {
    return (
      <View style={{ padding: spacing.lg, gap: spacing.md }}>
        <AppText tokens={tokens}>{t('errorTitle')}</AppText>
        <AppText tokens={tokens}>{t('errorBody')}</AppText>
        <AppButton tokens={tokens} label={t('retry')} onPress={() => void load()} />
      </View>
    );
  }

  const planLabel = billing?.plan === 'pro' ? t('billingPlanPro') : t('billingPlanFree');
  const statusKey =
    billing?.status === 'active'
      ? 'billingStatusActive'
      : billing?.status === 'canceled'
        ? 'billingStatusCanceled'
        : billing?.status === 'expired'
          ? 'billingStatusExpired'
          : billing?.status === 'refunded'
            ? 'billingStatusRefunded'
            : 'billingStatusNone';

  return (
    <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xl }}>
      <AppText tokens={tokens} size="lg" weight="bold" accessibilityRole="header">
        {t('billingTitle')}
      </AppText>
      <AppText tokens={tokens} size="sm" weight="semibold">
        {t('educationWarning')}
      </AppText>
      {billing?.quotaExceeded ? (
        <View
          accessibilityRole="alert"
          style={{
            backgroundColor: tokens.warningBg,
            borderRadius: radius.lg,
            padding: spacing.md,
            gap: spacing.sm,
          }}
        >
          <AppText tokens={tokens} weight="bold">
            {t('billingQuotaTitle')}
          </AppText>
          <AppText tokens={tokens}>{t('billingQuotaBody')}</AppText>
          {billing.plan !== 'pro' ? (
            <AppButton tokens={tokens} label={t('billingUpgrade')} onPress={() => setConfirm(null)} />
          ) : null}
        </View>
      ) : null}
      <View style={{ backgroundColor: tokens.surface, borderRadius: radius.lg, padding: spacing.md, gap: spacing.sm }}>
        <AppText tokens={tokens} weight="semibold">
          {planLabel}
        </AppText>
        <AppText tokens={tokens}>{t(statusKey)}</AppText>
        <AppText tokens={tokens} tabular>
          {t('billingDaily')}: {billing?.dailyUsed ?? 0} / {billing?.dailyLimit ?? 0}
        </AppText>
        <AppText tokens={tokens} tabular>
          {t('billingMonthly')}: {billing?.monthlyUsed ?? 0} / {billing?.monthlyLimit ?? 0}
        </AppText>
        <AppText tokens={tokens} tabular>
          {t('billingPrice')}: {billing?.priceUsd ?? 0} USD
        </AppText>
        <AppText tokens={tokens} size="sm" tone="muted">
          {t('billingDataKept')}
        </AppText>
      </View>
      <AppText tokens={tokens} size="sm">
        {t('billingStoreRules')}
      </AppText>
      <AppText tokens={tokens} size="sm" tone="muted">
        {t('billingMockHint')}
      </AppText>
      {billing?.plan !== 'pro' ? (
        <AppButton
          tokens={tokens}
          label={t('billingBuy')}
          onPress={() =>
            void send('/billing/purchase', {
              schema_version: 1,
              store: storeForPlatform(),
              productId: PRO_PRODUCT_ID,
              receipt: mockReceipt(storeForPlatform(), PRO_PRODUCT_ID, `local${Date.now()}`),
            })
          }
        />
      ) : null}
      <AppButton
        tokens={tokens}
        variant="secondary"
        label={t('billingRestore')}
        onPress={() =>
          void send('/billing/restore', {
            schema_version: 1,
            store: storeForPlatform(),
            receipts: [],
          })
        }
      />
      {billing?.plan === 'pro' ? (
        <>
          <AppButton tokens={tokens} variant="secondary" label={t('billingCancel')} onPress={() => setConfirm('cancel')} />
          <AppButton tokens={tokens} variant="secondary" label={t('billingRefund')} onPress={() => setConfirm('refund')} />
        </>
      ) : null}
      {confirm ? (
        <View style={{ gap: spacing.sm, backgroundColor: tokens.surfaceMuted, borderRadius: radius.lg, padding: spacing.md }}>
          <AppText tokens={tokens}>{confirm === 'cancel' ? t('billingCancelConfirm') : t('billingRefundConfirm')}</AppText>
          <AppButton
            tokens={tokens}
            label={confirm === 'cancel' ? t('billingCancel') : t('billingRefund')}
            onPress={() =>
              void send(confirm === 'cancel' ? '/billing/cancel' : '/billing/refund', {
                schema_version: 1,
                confirm: true,
              })
            }
          />
        </View>
      ) : null}
      {message ? (
        <AppText tokens={tokens} tone="danger">
          {message}
        </AppText>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('profile')}
        onPress={() => setRoute('profile')}
        style={{ minHeight: touchTarget, justifyContent: 'center' }}
      >
        <AppText tokens={tokens} tone="accent">
          {t('profile')}
        </AppText>
      </Pressable>
    </ScrollView>
  );
}
