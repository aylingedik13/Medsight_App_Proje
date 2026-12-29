import {
  articleFilterIds,
  radius,
  spacing,
  touchTarget,
  type ArticleFilterId,
  type ArticleItem,
  type ThemeTokens,
} from '@medsight/shared';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, TextInput, View } from 'react-native';

import { apiFetch } from '@/auth/session';
import { AppButton } from '@/components/ui/app-button';
import { AppText } from '@/components/ui/app-text';
import { Pill } from '@/components/ui/pill';
import { ScreenHeader } from '@/components/ui/screen-header';
import { ScreenState } from '@/components/ui/screen-state';
import { useCopy } from '@/i18n/use-copy';
import { useAppStore } from '@/state/app-store';
import { getNotesVault } from '@/vault/runtime';

const filterKey: Record<ArticleFilterId, 'articlesFilterSourced' | 'articlesFilterTr' | 'articlesFilterEn' | 'articlesFilterOpen'> = {
  sourced: 'articlesFilterSourced',
  tr: 'articlesFilterTr',
  en: 'articlesFilterEn',
  open: 'articlesFilterOpen',
};

export function ArticlesScreen({ tokens }: { tokens: ThemeTokens }) {
  const { t, locale } = useCopy();
  const connection = useAppStore((state) => state.connection);
  const authenticated = useAppStore((state) => state.authenticated);
  const setRoute = useAppStore((state) => state.setRoute);
  const [status, setStatus] = useState<'loading' | 'ready' | 'empty' | 'error' | 'offline'>('loading');
  const [filter, setFilter] = useState<ArticleFilterId>('sourced');
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<ArticleItem[]>([]);
  const [summary, setSummary] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (connection === 'offline') {
      setStatus('offline');
      return;
    }
    if (!authenticated) {
      setStatus('error');
      setMessage(t('articlesNeedLogin'));
      return;
    }
    setStatus('loading');
    try {
      const params = new URLSearchParams({ filter, locale });
      if (query.trim()) params.set('q', query.trim());
      const response = await apiFetch(`/sigi/articles?${params.toString()}`);
      if (response.status === 426) {
        setStatus('error');
        setMessage(t('clientOutdated'));
        return;
      }
      if (!response.ok) {
        setStatus('error');
        return;
      }
      const body = (await response.json()) as { items?: ArticleItem[] };
      const next = body.items ?? [];
      setItems(next);
      setStatus(next.length === 0 ? 'empty' : 'ready');
    } catch {
      setStatus('error');
    }
  }, [authenticated, connection, filter, locale, query, t]);

  useEffect(() => {
    void Promise.resolve().then(() => load());
  }, [load]);

  async function addNote(item: ArticleItem) {
    const vault = await getNotesVault();
    await vault.upsert({
      title: item.title,
      body: `${item.title}\n${item.journal} · ${item.year}\n${item.excerpt}`,
      tags: ['lesson'],
    });
    setMessage(t('articlesSavedNote'));
  }

  if (status !== 'ready' && status !== 'empty') {
    return (
      <View style={{ flex: 1, backgroundColor: tokens.bg }}>
        <ScreenHeader tokens={tokens} title={t('articles')} />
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
      <ScreenHeader tokens={tokens} title={t('articles')} />
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}
        ListHeaderComponent={
          <View style={{ gap: spacing.md }}>
            <AppText tokens={tokens} size="sm" weight="semibold">
              {t('educationWarning')}
            </AppText>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={t('articlesSearch')}
              placeholderTextColor={tokens.muted}
              accessibilityLabel={t('articlesSearch')}
              style={{
                minHeight: touchTarget,
                borderRadius: radius.pill,
                borderWidth: 1,
                borderColor: tokens.border,
                backgroundColor: tokens.surface,
                color: tokens.text,
                paddingHorizontal: spacing.lg,
              }}
            />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
              {articleFilterIds.map((item) => (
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
            {summary ? <AppText tokens={tokens}>{summary}</AppText> : null}
            {message ? <AppText tokens={tokens}>{message}</AppText> : null}
          </View>
        }
        ListEmptyComponent={
          <AppText tokens={tokens} tone="muted">
            {t('articlesEmpty')}
          </AppText>
        }
        renderItem={({ item }) => (
          <View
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
              {item.journal} · {item.year}
            </AppText>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
              <Pill tokens={tokens} label={item.inPool ? t('articlesInPool') : t('articlesNotInPool')} tone="accent" />
              <Pill
                tokens={tokens}
                label={item.translationSummary ? t('radarLangEnSummary') : item.language === 'tr' ? t('radarLangTr') : 'EN'}
              />
              <Pill tokens={tokens} label={item.license} />
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
              <AppButton
                tokens={tokens}
                variant="secondary"
                label={t('articlesSummarize')}
                onPress={() => setSummary(item.excerpt)}
                style={{ flex: 1, borderRadius: radius.pill }}
              />
              {item.inPool ? (
                <AppButton
                  tokens={tokens}
                  variant="secondary"
                  label={t('articlesAddNote')}
                  onPress={() => void addNote(item)}
                  style={{ flex: 1, borderRadius: radius.pill }}
                />
              ) : (
                <AppButton
                  tokens={tokens}
                  variant="secondary"
                  label={t('articlesPropose')}
                  onPress={() => {
                    setMessage(t('articlesProposeHint'));
                    setRoute('sigi');
                  }}
                  style={{ flex: 1, borderRadius: radius.pill }}
                />
              )}
            </View>
          </View>
        )}
      />
    </View>
  );
}
