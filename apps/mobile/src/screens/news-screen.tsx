import {
  newsFilterIds,
  radius,
  spacing,
  touchTarget,
  type NewsFilterId,
  type ThemeTokens,
} from '@medsight/shared';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, Linking, Pressable, View } from 'react-native';

import { apiFetch } from '@/auth/session';
import { AppButton } from '@/components/ui/app-button';
import { AppText } from '@/components/ui/app-text';
import { Pill } from '@/components/ui/pill';
import { ScreenHeader } from '@/components/ui/screen-header';
import { ScreenState } from '@/components/ui/screen-state';
import { useCopy } from '@/i18n/use-copy';
import { nextPermission, type RadarPermission } from '@/radar/permissions';
import { useAppStore } from '@/state/app-store';

type NewsItem = {
  id: string;
  title: string;
  sourceName: string;
  sourceUrl: string;
  publishedLabel: string;
  verified: boolean;
  sponsored: boolean;
  labeledSponsored: boolean;
  lang: 'tr' | 'en';
  translationSummary: boolean;
};

const filterKey: Record<NewsFilterId, 'newsFilterAll' | 'newsFilterDomestic' | 'newsFilterAbroad' | 'newsFilterBranch'> = {
  all: 'newsFilterAll',
  domestic: 'newsFilterDomestic',
  abroad: 'newsFilterAbroad',
  branch: 'newsFilterBranch',
};

export function NewsScreen({ tokens }: { tokens: ThemeTokens }) {
  const { t, locale } = useCopy();
  const connection = useAppStore((state) => state.connection);
  const authenticated = useAppStore((state) => state.authenticated);
  const radarFocusItemId = useAppStore((state) => state.radarFocusItemId);
  const [status, setStatus] = useState<'loading' | 'ready' | 'empty' | 'error' | 'offline'>('loading');
  const [filter, setFilter] = useState<NewsFilterId>('all');
  const [source, setSource] = useState<string | null>(null);
  const [sources, setSources] = useState<string[]>([]);
  const [items, setItems] = useState<NewsItem[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [notifyPermission, setNotifyPermission] = useState<RadarPermission>('unknown');
  const [newsEnabled, setNewsEnabled] = useState(true);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(
    async (nextCursor?: string | null) => {
      if (connection === 'offline') {
        setStatus('offline');
        return;
      }
      if (!authenticated) {
        setStatus('error');
        setMessage(t('newsNeedLogin'));
        return;
      }
      if (!nextCursor) setStatus('loading');
      try {
        const params = new URLSearchParams({ filter, timeZone: 'Europe/Istanbul', locale });
        if (source) params.set('source', source);
        if (nextCursor) params.set('cursor', nextCursor);
        const response = await apiFetch(`/news?${params.toString()}`);
        if (!response.ok) {
          setStatus('error');
          return;
        }
        const body = (await response.json()) as { items?: NewsItem[]; nextCursor?: string | null; sources?: string[] };
        const nextItems = body.items ?? [];
        setItems((current) => (nextCursor ? [...current, ...nextItems] : nextItems));
        setCursor(body.nextCursor ?? null);
        setSources(body.sources ?? []);
        setStatus(nextItems.length === 0 && !nextCursor ? 'empty' : 'ready');
      } catch {
        setStatus('error');
      }
    },
    [authenticated, connection, filter, locale, source, t],
  );

  useEffect(() => {
    void Promise.resolve().then(() => load());
  }, [load]);

  useEffect(() => {
    let cancelled = false;
    void apiFetch('/radar/prefs')
      .then(async (response) => {
        if (!response.ok || cancelled) return;
        const body: unknown = await response.json();
        if (!body || typeof body !== 'object') return;
        if ('notifyPermission' in body && (body.notifyPermission === 'granted' || body.notifyPermission === 'denied' || body.notifyPermission === 'unknown')) {
          setNotifyPermission(body.notifyPermission);
        }
        if ('newsEnabled' in body && typeof body.newsEnabled === 'boolean') setNewsEnabled(body.newsEnabled);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  async function savePermission(allow: boolean) {
    const next = nextPermission(notifyPermission, allow);
    setNotifyPermission(next);
    if (next === 'denied') setMessage(t('radarPermissionDenied'));
    let opportunityEnabled = true;
    let nextNewsEnabled = newsEnabled;
    try {
      const current = await apiFetch('/radar/prefs');
      if (current.ok) {
        const body: unknown = await current.json();
        if (body && typeof body === 'object' && 'opportunityEnabled' in body && typeof body.opportunityEnabled === 'boolean') {
          opportunityEnabled = body.opportunityEnabled;
        }
        if (body && typeof body === 'object' && 'newsEnabled' in body && typeof body.newsEnabled === 'boolean') {
          nextNewsEnabled = body.newsEnabled;
          setNewsEnabled(body.newsEnabled);
        }
      }
    } catch {
      opportunityEnabled = true;
    }
    await apiFetch('/radar/prefs', {
      method: 'PUT',
      body: JSON.stringify({
        schema_version: 1,
        newsEnabled: nextNewsEnabled,
        opportunityEnabled,
        notifyPermission: next,
        calendarPermission: 'unknown',
      }),
    });
  }

  if (status !== 'ready' && status !== 'empty') {
    return (
      <View style={{ flex: 1, backgroundColor: tokens.bg }}>
        <ScreenHeader tokens={tokens} title={t('news')} />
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
      <ScreenHeader tokens={tokens} title={t('news')} />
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
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {newsFilterIds.map((item) => (
              <Pressable
                key={item}
                accessibilityRole="button"
                accessibilityState={{ selected: filter === item }}
                accessibilityLabel={t(filterKey[item])}
                onPress={() => setFilter(item)}
                style={{
                  minHeight: touchTarget,
                  paddingHorizontal: spacing.md,
                  borderRadius: radius.pill,
                  justifyContent: 'center',
                  backgroundColor: filter === item ? tokens.chipSelectedBg : tokens.chipBg,
                  borderWidth: 1,
                  borderColor: filter === item ? tokens.chipSelectedBg : tokens.border,
                }}
              >
                <AppText tokens={tokens} style={{ color: filter === item ? tokens.chipSelectedText : tokens.chipText }}>
                  {t(filterKey[item])}
                </AppText>
              </Pressable>
            ))}
          </View>
          <AppText tokens={tokens} size="sm" tone="muted">
            {t('newsFilterSource')}
          </AppText>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('newsFilterSourceAll')}
              onPress={() => setSource(null)}
              style={{
                minHeight: touchTarget,
                paddingHorizontal: spacing.md,
                borderRadius: radius.pill,
                justifyContent: 'center',
                backgroundColor: source === null ? tokens.chipSelectedBg : tokens.chipBg,
              }}
            >
              <AppText tokens={tokens} style={{ color: source === null ? tokens.chipSelectedText : tokens.chipText }}>
                {t('newsFilterSourceAll')}
              </AppText>
            </Pressable>
            {sources.map((name) => (
              <Pressable
                key={name}
                accessibilityRole="button"
                accessibilityLabel={name}
                onPress={() => setSource(name)}
                style={{
                  minHeight: touchTarget,
                  paddingHorizontal: spacing.md,
                  borderRadius: radius.pill,
                  justifyContent: 'center',
                  backgroundColor: source === name ? tokens.chipSelectedBg : tokens.chipBg,
                }}
              >
                <AppText tokens={tokens} style={{ color: source === name ? tokens.chipSelectedText : tokens.chipText }}>
                  {name}
                </AppText>
              </Pressable>
            ))}
          </View>
          {notifyPermission === 'unknown' ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
              <AppButton tokens={tokens} label={t('radarNotifyAsk')} onPress={() => void savePermission(true)} />
              <AppButton tokens={tokens} variant="secondary" label={t('radarNotifyDeny')} onPress={() => void savePermission(false)} />
            </View>
          ) : null}
          {notifyPermission === 'denied' ? (
            <AppText tokens={tokens} size="sm">
              {t('radarPermissionOff')}
            </AppText>
          ) : null}
          {notifyPermission === 'denied' || message ? (
            <AppText tokens={tokens} size="sm">
              {message ?? t('radarPermissionDenied')}
            </AppText>
          ) : null}
        </View>
      }
      ListEmptyComponent={
        <AppText tokens={tokens} tone="muted">
          {t('newsEmpty')}
        </AppText>
      }
      ListFooterComponent={
        cursor ? <AppButton tokens={tokens} variant="secondary" label={t('feedLoadMore')} onPress={() => void load(cursor)} /> : undefined
      }
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={item.title}
          accessibilityState={{ selected: radarFocusItemId === item.id }}
          onPress={() => void Linking.openURL(item.sourceUrl)}
          style={{
            backgroundColor: tokens.surface,
            borderRadius: radius.lg,
            padding: spacing.md,
            gap: spacing.sm,
            borderWidth: radarFocusItemId === item.id ? 2 : 1,
            borderColor: radarFocusItemId === item.id ? tokens.accent : tokens.border,
            flexDirection: 'row',
          }}
        >
          <View
            style={{
              width: 72,
              height: 72,
              borderRadius: radius.md,
              backgroundColor: tokens.cardMedia,
            }}
          />
          <View style={{ flex: 1, gap: spacing.xs }}>
            <AppText tokens={tokens} size="sm" tone="muted">
              {item.sourceName} · {item.publishedLabel}
            </AppText>
            <AppText tokens={tokens} weight="semibold">
              {item.title}
            </AppText>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
              {item.sponsored && item.labeledSponsored ? (
                <Pill tokens={tokens} label={t('radarSponsored')} tone="warning" />
              ) : (
                <Pill tokens={tokens} label={t('radarVerified')} tone="accent" />
              )}
              <Pill tokens={tokens} label={item.translationSummary ? t('radarLangEnSummary') : t('radarLangTr')} />
            </View>
          </View>
        </Pressable>
      )}
    />
    </View>
  );
}
