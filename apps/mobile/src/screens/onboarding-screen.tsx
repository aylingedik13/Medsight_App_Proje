import {
  departmentLabel,
  filterDepartments,
  radius,
  spacing,
  touchTarget,
  type ThemeTokens,
} from '@medsight/shared';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton } from '@/components/ui/app-button';
import { AppText } from '@/components/ui/app-text';
import { useCopy } from '@/i18n/use-copy';
import { useAppStore } from '@/state/app-store';

export function OnboardingScreen({ tokens }: { tokens: ThemeTokens }) {
  const step = useAppStore((state) => state.onboardingStep);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: tokens.bg }}>
      {step === 'language' ? <LanguageStep tokens={tokens} /> : <DepartmentStep tokens={tokens} />}
    </SafeAreaView>
  );
}

function LanguageStep({ tokens }: { tokens: ThemeTokens }) {
  const { t, locale } = useCopy();
  const setLocale = useAppStore((state) => state.setLocale);
  const setOnboardingStep = useAppStore((state) => state.setOnboardingStep);

  return (
    <View
      style={{
        flex: 1,
        padding: spacing.xl,
        gap: spacing.lg,
        justifyContent: 'center',
        width: '100%',
        maxWidth: 480,
        alignSelf: 'center',
      }}
    >
      <AppText tokens={tokens} size="xl" weight="bold" accessibilityRole="header">
        {t('chooseLanguage')}
      </AppText>
      <AppText tokens={tokens} tone="muted">
        {t('educationWarning')}
      </AppText>
      <AppButton
        tokens={tokens}
        variant={locale === 'tr' ? 'primary' : 'secondary'}
        label="Türkçe"
        onPress={() => setLocale('tr')}
      />
      <AppButton
        tokens={tokens}
        variant={locale === 'en' ? 'primary' : 'secondary'}
        label="English"
        onPress={() => setLocale('en')}
      />
      <AppButton tokens={tokens} label={t('continue')} onPress={() => setOnboardingStep('department')} />
    </View>
  );
}

function DepartmentStep({ tokens }: { tokens: ThemeTokens }) {
  const { t, locale } = useCopy();
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const [customLabel, setCustomLabel] = useState('');
  const selected = useAppStore((state) => state.selectedDepartments);
  const extras = useAppStore((state) => state.customDepartments);
  const toggleDepartment = useAppStore((state) => state.toggleDepartment);
  const addCustomDepartment = useAppStore((state) => state.addCustomDepartment);
  const completeOnboarding = useAppStore((state) => state.completeOnboarding);
  const filtered = useMemo(() => filterDepartments(query, extras), [query, extras]);

  return (
    <View style={{ flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center' }}>
      <View style={{ paddingHorizontal: spacing.lg, paddingVertical: spacing.md }}>
        <AppText tokens={tokens} size="lg" weight="bold" accessibilityRole="header">
          {t('chooseDepartment')}
        </AppText>
      </View>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder={t('searchDepartment')}
        placeholderTextColor={tokens.muted}
        accessibilityLabel={t('searchDepartment')}
        style={{
          marginHorizontal: spacing.lg,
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
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 120 }}>
        <DepartmentGroup
          tokens={tokens}
          title={t('lisans')}
          items={filtered.lisans}
          locale={locale}
          selected={selected}
          onToggle={toggleDepartment}
        />
        <DepartmentGroup
          tokens={tokens}
          title={t('onlisans')}
          items={filtered.onlisans}
          locale={locale}
          selected={selected}
          onToggle={toggleDepartment}
        />
        {filtered.extras.length ? (
          <DepartmentGroup
            tokens={tokens}
            title={t('addDepartment')}
            items={filtered.extras}
            locale={locale}
            selected={selected}
            onToggle={toggleDepartment}
          />
        ) : null}
        <AppText tokens={tokens} tone="muted" size="sm">
          {t('departmentMissing')}
        </AppText>
        <AppButton
          tokens={tokens}
          variant="secondary"
          label={t('addDepartment')}
          onPress={() => setAdding(true)}
        />
        {adding ? (
          <View style={{ gap: spacing.sm }}>
            <TextInput
              value={customLabel}
              onChangeText={setCustomLabel}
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
            <AppButton
              tokens={tokens}
              label={t('addDepartment')}
              onPress={() => {
                addCustomDepartment(customLabel);
                setCustomLabel('');
                setAdding(false);
              }}
            />
          </View>
        ) : null}
      </ScrollView>
      <View style={{ padding: spacing.lg }}>
        <AppButton
          tokens={tokens}
          label={`${t('applyDepartments')} (${selected.length} ${t('selectedCount')})`}
          onPress={completeOnboarding}
        />
      </View>
    </View>
  );
}

function DepartmentGroup({
  tokens,
  title,
  items,
  locale,
  selected,
  onToggle,
}: {
  tokens: ThemeTokens;
  title: string;
  items: readonly { id: string; labelTr: string; labelEn: string }[];
  locale: string;
  selected: string[];
  onToggle: (id: string) => void;
}) {
  const { t } = useCopy();
  if (!items.length) return null;
  return (
    <View style={{ gap: spacing.sm }}>
      <AppText tokens={tokens} tone="muted" size="xs" weight="semibold">
        {title}
      </AppText>
      {items.map((item) => {
        const isSelected = selected.includes(item.id);
        return (
          <Pressable
            key={item.id}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: isSelected }}
            accessibilityLabel={`${departmentLabel(locale, item)}, ${isSelected ? t('selected') : t('notSelected')}`}
            onPress={() => onToggle(item.id)}
            style={{
              minHeight: touchTarget,
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.md,
            }}
          >
            <View
              style={{
                width: 24,
                height: 24,
                borderRadius: 6,
                borderWidth: 1,
                borderColor: tokens.border,
                backgroundColor: isSelected ? tokens.accent : tokens.surface,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {isSelected ? (
                <AppText tokens={tokens} tone="inverse" size="sm" weight="bold">
                  ✓
                </AppText>
              ) : null}
            </View>
            <AppText tokens={tokens} weight="medium">
              {departmentLabel(locale, item)}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}
