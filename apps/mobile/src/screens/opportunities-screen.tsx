import {
  formatLocaleDate,
  radius,
  spacing,
  type OpportunityScanPublished,
  type ScholarshipProviderView,
  type ThemeTokens,
} from '@medsight/shared';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, Linking, View } from 'react-native';

import { apiFetch } from '@/auth/session';
import { AppButton } from '@/components/ui/app-button';
import { AppText } from '@/components/ui/app-text';
import { Pill } from '@/components/ui/pill';
import { ScreenHeader } from '@/components/ui/screen-header';
import { ScreenState } from '@/components/ui/screen-state';
import { useCopy } from '@/i18n/use-copy';
import { nextPermission, type RadarPermission } from '@/radar/permissions';
import { recordDevError } from '@/state/dev-error';
import { useAppStore } from '@/state/app-store';

type OpportunityItem = {
  id: string;
  title: string;
  institution?: string;
  country: string;
  kind: string;
  scope?: 'yurt_ici' | 'yurt_disi';
  sourceUrl: string;
  verified: boolean;
  sponsored: boolean;
  labeledSponsored: boolean;
  deadlineLabel: string | null;
  expired: boolean;
  online?: boolean;
  feeStatus?: 'free' | 'paid' | 'unknown';
  publishedAt?: string;
  publishedLabel?: string;
  sample?: boolean;
  fromScan?: boolean;
};

function kindLabel(kind: string, t: (key: 'oppKindBurs' | 'oppKindStaj' | 'oppKindKonferans' | 'oppKindHackathon' | 'oppKindHibe' | 'oppKindDegisim' | 'oppKindKurs' | 'oppKindGirisim' | 'oppKindBulusma') => string): string {
  if (kind === 'burs') return t('oppKindBurs');
  if (kind === 'staj') return t('oppKindStaj');
  if (kind === 'konferans') return t('oppKindKonferans');
  if (kind === 'hackathon') return t('oppKindHackathon');
  if (kind === 'hibe') return t('oppKindHibe');
  if (kind === 'degisim') return t('oppKindDegisim');
  if (kind === 'kurs') return t('oppKindKurs');
  if (kind === 'girisim') return t('oppKindGirisim');
  if (kind === 'bulusma') return t('oppKindBulusma');
  return kind;
}

function feeLabel(
  fee: OpportunityItem['feeStatus'],
  t: (key: 'oppFeeFree' | 'oppFeePaid' | 'oppFeeUnknown') => string,
): string {
  if (fee === 'free') return t('oppFeeFree');
  if (fee === 'paid') return t('oppFeePaid');
  return t('oppFeeUnknown');
}

function scanToItem(item: OpportunityScanPublished, locale: string): OpportunityItem {
  return {
    id: item.id,
    title: item.title,
    institution: item.sourceName,
    country: item.country,
    kind: item.kind ?? 'burs',
    sourceUrl: item.officialUrl,
    verified: true,
    sponsored: item.sponsored,
    labeledSponsored: item.labeledSponsored,
    deadlineLabel: item.deadlineAt ? formatLocaleDate(item.deadlineAt, locale) : null,
    expired: item.expired,
    online: item.online,
    feeStatus: item.feeStatus,
    publishedAt: item.publishedAt,
    sample: true,
    fromScan: true,
  };
}

export function OpportunitiesScreen({ tokens }: { tokens: ThemeTokens }) {
  const { t, locale } = useCopy();
  const connection = useAppStore((state) => state.connection);
  const authenticated = useAppStore((state) => state.authenticated);
  const radarFocusItemId = useAppStore((state) => state.radarFocusItemId);
  const [status, setStatus] = useState<'loading' | 'ready' | 'empty' | 'error' | 'offline'>('loading');
  const [items, setItems] = useState<OpportunityItem[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [calendarPermission, setCalendarPermission] = useState<RadarPermission>('unknown');
  const [message, setMessage] = useState<string | null>(null);
  const [providerStatus, setProviderStatus] = useState<'loading' | 'ready' | 'empty' | 'error' | 'offline'>('loading');
  const [providers, setProviders] = useState<ScholarshipProviderView[]>([]);

  const load = useCallback(
    async (nextCursor?: string | null) => {
      if (connection === 'offline') {
        setStatus('offline');
        return;
      }
      if (!authenticated) {
        setStatus('error');
        setMessage(t('oppNeedLogin'));
        return;
      }
      if (!nextCursor) setStatus('loading');
      try {
        const params = new URLSearchParams({ timeZone: 'Europe/Istanbul', locale });
        if (nextCursor) params.set('cursor', nextCursor);
        const response = await apiFetch(`/opportunities?${params.toString()}`);
        if (!response.ok) {
          setStatus('error');
          return;
        }
        const body = (await response.json()) as { items?: OpportunityItem[]; nextCursor?: string | null };
        const radarItems = (body.items ?? []).map((item) => ({ ...item, sample: item.sample ?? false }));
        let scanItems: OpportunityItem[] = [];
        if (!nextCursor) {
          const scanResponse = await apiFetch('/opportunity-scan/published');
          if (scanResponse.ok) {
            const scanBody = (await scanResponse.json()) as { items?: OpportunityScanPublished[] };
            scanItems = (scanBody.items ?? []).map((item) => scanToItem(item, locale));
          }
        }
        const nextItems = nextCursor ? radarItems : [...scanItems, ...radarItems];
        setItems((current) => (nextCursor ? [...current, ...radarItems] : nextItems));
        setCursor(body.nextCursor ?? null);
        setStatus(nextItems.length === 0 && !nextCursor ? 'empty' : 'ready');
      } catch (error) {
        recordDevError('opportunities', error);
        setStatus('error');
      }
    },
    [authenticated, connection, locale, t],
  );

  const loadProviders = useCallback(async () => {
    if (connection === 'offline') {
      setProviderStatus('offline');
      return;
    }
    if (!authenticated) {
      setProviderStatus('error');
      setMessage(t('scholarshipNeedLogin'));
      return;
    }
    setProviderStatus('loading');
    try {
      const params = new URLSearchParams({ locale });
      const response = await apiFetch(`/scholarship-providers?${params.toString()}`);
      if (!response.ok) {
        setProviderStatus('error');
        return;
      }
      const body = (await response.json()) as { items?: ScholarshipProviderView[] };
      const nextItems = (body.items ?? []).filter(
        (item) => item.verified && item.officialUrl.startsWith('https://') && (!item.sponsored || item.labeledSponsored),
      );
      setProviders(nextItems);
      setProviderStatus(nextItems.length === 0 ? 'empty' : 'ready');
    } catch (error) {
      recordDevError('opportunities', error);
      setProviderStatus('error');
    }
  }, [authenticated, connection, locale, t]);

  useEffect(() => {
    void Promise.resolve().then(() => load());
  }, [load]);

  useEffect(() => {
    void Promise.resolve().then(() => loadProviders());
  }, [loadProviders]);

  async function saveCalendarPermission(allow: boolean) {
    const next = nextPermission(calendarPermission, allow);
    setCalendarPermission(next);
    if (next === 'denied') setMessage(t('radarPermissionDenied'));
    let newsEnabled = true;
    let opportunityEnabled = true;
    let notifyPermission: RadarPermission = 'unknown';
    try {
      const current = await apiFetch('/radar/prefs');
      if (current.ok) {
        const body: unknown = await current.json();
        if (body && typeof body === 'object') {
          if ('newsEnabled' in body && typeof body.newsEnabled === 'boolean') newsEnabled = body.newsEnabled;
          if ('opportunityEnabled' in body && typeof body.opportunityEnabled === 'boolean') {
            opportunityEnabled = body.opportunityEnabled;
          }
          if (
            'notifyPermission' in body &&
            (body.notifyPermission === 'granted' || body.notifyPermission === 'denied' || body.notifyPermission === 'unknown')
          ) {
            notifyPermission = body.notifyPermission;
          }
        }
      }
    } catch {
      newsEnabled = true;
    }
    await apiFetch('/radar/prefs', {
      method: 'PUT',
      body: JSON.stringify({
        schema_version: 1,
        newsEnabled,
        opportunityEnabled,
        notifyPermission,
        calendarPermission: next,
      }),
    });
  }

  async function addCalendar(item: OpportunityItem) {
    if (item.expired) {
      setMessage(t('oppDeadlinePassed'));
      return;
    }
    const response = await apiFetch(`/opportunities/${item.id}/calendar`, {
      method: 'POST',
      body: JSON.stringify({ schema_version: 1, timeZone: 'Europe/Istanbul' }),
    });
    if (response.status === 422) {
      setMessage(t('oppDeadlinePassed'));
      return;
    }
    if (!response.ok) {
      setMessage(t('errorBody'));
      return;
    }
    const body = (await response.json()) as { added?: boolean; reason?: string };
    setMessage(body.added ? t('oppCalendarAdded') : t('radarPermissionDenied'));
  }

  if (status !== 'ready' && status !== 'empty') {
    return (
      <View style={{ flex: 1, backgroundColor: tokens.bg }}>
        <ScreenHeader tokens={tokens} title={t('opportunities')} />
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
      <ScreenHeader tokens={tokens} title={t('opportunities')} />
    <FlatList
      data={items}
      keyExtractor={(item) => item.id}
      style={{ flex: 1, backgroundColor: tokens.bg }}
      contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}
      ListHeaderComponent={
        <View style={{ gap: spacing.md }}>
          <View style={{ padding: spacing.md, borderRadius: radius.md, backgroundColor: tokens.warningBg }}>
            <AppText tokens={tokens} size="sm" weight="semibold" style={{ color: tokens.warningText }}>
              {t('educationWarning')}
            </AppText>
          </View>
          {calendarPermission === 'unknown' ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
              <AppButton tokens={tokens} label={t('radarCalendarAsk')} onPress={() => void saveCalendarPermission(true)} />
              <AppButton
                tokens={tokens}
                variant="secondary"
                label={t('radarCalendarDeny')}
                onPress={() => void saveCalendarPermission(false)}
              />
            </View>
          ) : null}
          {message ? <AppText tokens={tokens}>{message}</AppText> : null}
          <AppText tokens={tokens} size="lg" weight="semibold" accessibilityRole="header">
            {t('scholarshipProviders')}
          </AppText>
          <AppText tokens={tokens} size="sm" tone="muted">
            {t('scholarshipApplyNote')}
          </AppText>
          {providerStatus !== 'ready' ? (
            <View style={{ minHeight: 160 }}>
              <ScreenState tokens={tokens} status={providerStatus} onRetry={() => void loadProviders()} />
            </View>
          ) : (
            providers.map((provider) => (
              <View
                key={provider.id}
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
                  {provider.name}
                </AppText>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                  {provider.sample ? <Pill tokens={tokens} label={t('scholarshipSample')} /> : null}
                  {provider.sponsored && provider.labeledSponsored ? (
                    <Pill tokens={tokens} label={t('radarSponsored')} tone="warning" />
                  ) : (
                    <Pill tokens={tokens} label={t('radarVerified')} tone="accent" />
                  )}
                </View>
                <AppText tokens={tokens} size="sm">
                  {provider.summary}
                </AppText>
                <AppText tokens={tokens} size="sm">
                  {t('scholarshipConditions')}: {provider.conditions}
                </AppText>
                <View style={{ padding: spacing.sm, borderRadius: radius.md, backgroundColor: tokens.warningBg }}>
                  <AppText tokens={tokens} size="sm" weight="semibold" style={{ color: tokens.warningText }}>
                    {t('scholarshipInfoWarning')}
                  </AppText>
                </View>
                <AppText tokens={tokens} size="sm" tone="muted">
                  {t('scholarshipLastVerified')}: {formatLocaleDate(provider.lastVerifiedAt, locale)}
                </AppText>
                <AppButton
                  tokens={tokens}
                  variant="secondary"
                  label={t('scholarshipOpenOfficial')}
                  onPress={() => {
                    if (!provider.officialUrl.startsWith('https://')) return;
                    void Linking.openURL(provider.officialUrl);
                  }}
                />
              </View>
            ))
          )}
        </View>
      }
      ListEmptyComponent={
        <AppText tokens={tokens} tone="muted">
          {t('oppEmpty')}
        </AppText>
      }
      ListFooterComponent={
        cursor ? <AppButton tokens={tokens} variant="secondary" label={t('feedLoadMore')} onPress={() => void load(cursor)} /> : undefined
      }
      renderItem={({ item }) => (
        <View
          accessibilityState={{ selected: radarFocusItemId === item.id }}
          style={{
            backgroundColor: tokens.surface,
            borderRadius: radius.lg,
            padding: spacing.md,
            gap: spacing.sm,
            borderWidth: radarFocusItemId === item.id ? 2 : 1,
            borderColor: radarFocusItemId === item.id ? tokens.accent : tokens.border,
          }}
        >
          <AppText tokens={tokens} weight="semibold">
            {item.title}
          </AppText>
          <AppText tokens={tokens} size="sm" tone="muted">
            {item.institution} · {item.online ? t('oppOnline') : item.country}
          </AppText>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {item.sample ? <Pill tokens={tokens} label={t('oppSample')} /> : null}
            {item.sponsored && item.labeledSponsored ? (
              <Pill tokens={tokens} label={t('radarSponsored')} tone="warning" />
            ) : (
              <Pill tokens={tokens} label={t('radarVerified')} tone="accent" />
            )}
            {item.scope ? (
              <Pill tokens={tokens} label={item.scope === 'yurt_ici' ? t('oppScopeDomestic') : t('oppScopeAbroad')} />
            ) : null}
            <Pill tokens={tokens} label={kindLabel(item.kind, t)} />
          </View>
          {item.publishedLabel || item.publishedAt ? (
            <AppText tokens={tokens} size="sm">
              {t('oppDate')}: {item.publishedLabel ?? (item.publishedAt ? formatLocaleDate(item.publishedAt, locale) : '')}
            </AppText>
          ) : null}
          <AppText tokens={tokens} size="sm">
            {t('oppFee')}: {feeLabel(item.feeStatus, t)}
          </AppText>
          <AppText tokens={tokens} size="sm">
            {t('oppDeadline')}: {item.deadlineLabel}
          </AppText>
          {item.expired ? (
            <AppText tokens={tokens} size="sm" weight="semibold">
              {t('oppDeadlinePassed')}
            </AppText>
          ) : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {item.fromScan ? null : (
              <AppButton
                tokens={tokens}
                variant="secondary"
                label={t('oppAddCalendar')}
                onPress={() => void addCalendar(item)}
                style={{ flex: 1, borderRadius: radius.pill }}
              />
            )}
            <AppButton
              tokens={tokens}
              variant="secondary"
              label={t('radarOpenSource')}
              onPress={() => void Linking.openURL(item.sourceUrl)}
              style={{ flex: 1, borderRadius: radius.pill }}
            />
          </View>
        </View>
      )}
    />
    </View>
  );
}
