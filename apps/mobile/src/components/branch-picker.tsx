import {
  branchCategories,
  branchLabel,
  branchListResponseSchema,
  filterBranches,
  radius,
  seedBranchCatalog,
  spacing,
  touchTarget,
  type BranchCategory,
  type BranchRecord,
  type ThemeTokens,
} from '@medsight/shared';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';

import { apiBase } from '@/auth/session';
import { AppButton } from '@/components/ui/app-button';
import { AppText } from '@/components/ui/app-text';
import { ScreenState } from '@/components/ui/screen-state';
import { useCopy } from '@/i18n/use-copy';
import { useAppStore } from '@/state/app-store';

const categoryKey: Record<BranchCategory, 'lisans' | 'onlisans' | 'healthWorker' | 'otherEnthusiast'> = {
  lisans: 'lisans',
  onlisans: 'onlisans',
  health_worker: 'healthWorker',
  other: 'otherEnthusiast',
};

type Props = {
  tokens: ThemeTokens;
  value: string | null;
  onChange: (id: string) => void;
};

export function BranchPicker({ tokens, value, onChange }: Props) {
  const { t, locale } = useCopy();
  const connection = useAppStore((state) => state.connection);
  const [status, setStatus] = useState<'loading' | 'ready' | 'empty' | 'error' | 'offline'>('loading');
  const [catalog, setCatalog] = useState<BranchRecord[]>(seedBranchCatalog);
  const [category, setCategory] = useState<BranchCategory | null>(null);
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const [customName, setCustomName] = useState('');
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (connection === 'offline') {
      setCatalog(seedBranchCatalog);
      setStatus('offline');
      return;
    }
    setStatus('loading');
    try {
      const response = await fetch(`${apiBase}/branches`);
      if (!response.ok) {
        setCatalog(seedBranchCatalog);
        setStatus('error');
        return;
      }
      const parsed = branchListResponseSchema.safeParse(await response.json());
      if (!parsed.success) {
        setCatalog(seedBranchCatalog);
        setStatus('error');
        return;
      }
      setCatalog(parsed.data.branches);
      setStatus(parsed.data.branches.length ? 'ready' : 'empty');
    } catch {
      setCatalog(seedBranchCatalog);
      setStatus('error');
    }
  }, [connection]);

  useEffect(() => {
    void Promise.resolve().then(() => load());
  }, [load]);

  const visible = useMemo(
    () => (category ? filterBranches(catalog, query, category) : []),
    [catalog, query, category],
  );

  async function suggest() {
    const name = customName.trim();
    if (!name || !category) {
      setMessage(t('branchSuggestNeedName'));
      return;
    }
    try {
      const response = await fetch(`${apiBase}/branches/suggest`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ schema_version: 1, name, category }),
      });
      if (!response.ok) {
        setMessage(t('branchCatalogError'));
        return;
      }
      setCustomName('');
      setAdding(false);
      setMessage(t('branchSuggestSent'));
    } catch {
      setMessage(t('offlineBody'));
    }
  }

  if (status === 'loading') {
    return <ScreenState tokens={tokens} status="loading" />;
  }

  return (
    <View style={{ gap: spacing.md }}>
      {status === 'error' || status === 'offline' ? (
        <ScreenState tokens={tokens} status={status} onRetry={() => void load()} />
      ) : null}
      {status === 'empty' ? <ScreenState tokens={tokens} status="empty" /> : null}
      <AppText tokens={tokens} weight="semibold">
        {category ? t('chooseBranch') : t('chooseCategory')}
      </AppText>
      {!category
        ? branchCategories.map((item) => (
            <Choice
              key={item}
              tokens={tokens}
              label={t(categoryKey[item])}
              selected={false}
              onPress={() => {
                setCategory(item);
                setQuery('');
                setAdding(false);
              }}
            />
          ))
        : (
          <>
            <AppButton
              tokens={tokens}
              variant="secondary"
              label={t(categoryKey[category])}
              onPress={() => setCategory(null)}
            />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={t('searchBranch')}
              placeholderTextColor={tokens.muted}
              accessibilityLabel={t('searchBranch')}
              style={{
                minHeight: touchTarget,
                borderRadius: radius.pill,
                borderWidth: 1,
                borderColor: tokens.border,
                backgroundColor: tokens.surface,
                color: tokens.text,
                paddingHorizontal: spacing.lg,
                fontFamily: 'IBMPlexSans-Regular',
              }}
            />
            {visible.length === 0 ? (
              <AppText tokens={tokens} tone="muted">
                {t('branchCatalogEmpty')}
              </AppText>
            ) : (
              <ScrollView style={{ maxHeight: 280 }} contentContainerStyle={{ gap: spacing.sm }}>
                {visible.map((item) => (
                  <Choice
                    key={item.id}
                    tokens={tokens}
                    label={branchLabel(locale, item)}
                    selected={value === item.id}
                    onPress={() => onChange(item.id)}
                  />
                ))}
              </ScrollView>
            )}
            <AppButton
              tokens={tokens}
              variant="secondary"
              label={t('addDepartment')}
              onPress={() => setAdding(true)}
            />
            {adding ? (
              <View style={{ gap: spacing.sm }}>
                <TextInput
                  value={customName}
                  onChangeText={setCustomName}
                  placeholder={t('customDepartmentPlaceholder')}
                  placeholderTextColor={tokens.muted}
                  accessibilityLabel={t('customDepartmentPlaceholder')}
                  style={{
                    minHeight: touchTarget,
                    borderRadius: radius.md,
                    borderWidth: 1,
                    borderColor: tokens.border,
                    color: tokens.text,
                    paddingHorizontal: spacing.md,
                    fontFamily: 'IBMPlexSans-Regular',
                  }}
                />
                <AppButton tokens={tokens} label={t('addDepartment')} onPress={() => void suggest()} />
              </View>
            ) : null}
          </>
        )}
      {message ? (
        <AppText tokens={tokens} tone="muted">
          {message}
        </AppText>
      ) : null}
    </View>
  );
}

function Choice({
  tokens,
  label,
  selected,
  onPress,
}: {
  tokens: ThemeTokens;
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      onPress={onPress}
      style={{
        minHeight: touchTarget,
        borderRadius: radius.md,
        backgroundColor: tokens.surface,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        paddingHorizontal: spacing.md,
      }}
    >
      <View
        style={{
          width: 22,
          height: 22,
          borderRadius: 6,
          borderWidth: 1,
          borderColor: selected ? tokens.accentFill : tokens.muted,
          backgroundColor: selected ? tokens.accentFill : tokens.surface,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {selected ? (
          <AppText tokens={tokens} size="xs" weight="bold" tone="fill">
            ✓
          </AppText>
        ) : null}
      </View>
      <AppText tokens={tokens}>{label}</AppText>
    </Pressable>
  );
}
