import { branchIdSchema, spacing, type ThemeTokens } from '@medsight/shared';
import { useState } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { apiFetch } from '@/auth/session';
import { BranchPicker } from '@/components/branch-picker';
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
        label={t('languageNameTr')}
        onPress={() => setLocale('tr')}
      />
      <AppButton
        tokens={tokens}
        variant={locale === 'en' ? 'primary' : 'secondary'}
        label={t('languageNameEn')}
        onPress={() => setLocale('en')}
      />
      <AppButton tokens={tokens} label={t('continue')} onPress={() => setOnboardingStep('department')} />
    </View>
  );
}

function DepartmentStep({ tokens }: { tokens: ThemeTokens }) {
  const { t } = useCopy();
  const selected = useAppStore((state) => state.selectedDepartments);
  const profile = useAppStore((state) => state.profile);
  const setSelectedBranch = useAppStore((state) => state.setSelectedBranch);
  const setProfile = useAppStore((state) => state.setProfile);
  const completeOnboarding = useAppStore((state) => state.completeOnboarding);
  const [branch, setBranch] = useState<string | null>(selected[0] ?? profile?.branch ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function apply() {
    if (!branch || busy) return;
    const parsedBranch = branchIdSchema.safeParse(branch);
    if (!parsedBranch.success) {
      setError(t('errorBody'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const response = await apiFetch('/me', {
        method: 'PATCH',
        body: JSON.stringify({ branch: parsedBranch.data }),
      });
      if (!response.ok) {
        setError(t('errorBody'));
        return;
      }
      const body: unknown = await response.json();
      if (
        body &&
        typeof body === 'object' &&
        'displayName' in body &&
        'username' in body &&
        typeof body.displayName === 'string' &&
        typeof body.username === 'string'
      ) {
        setProfile({
          displayName: body.displayName,
          username: body.username,
          branch: 'branch' in body && typeof body.branch === 'string' ? body.branch : parsedBranch.data,
          classYear: 'classYear' in body && typeof body.classYear === 'number' ? body.classYear : (profile?.classYear ?? null),
          declaredRole:
            'declaredRole' in body && typeof body.declaredRole === 'string' ? body.declaredRole : profile?.declaredRole,
          role: 'role' in body && typeof body.role === 'string' ? body.role : profile?.role,
          academicApproved: 'academicApproved' in body && body.academicApproved === true,
        });
      } else if (profile) {
        setProfile({ ...profile, branch: parsedBranch.data });
      }
      completeOnboarding();
    } catch {
      setError(t('offlineBody'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center', padding: spacing.lg, gap: spacing.md }}>
      <AppText tokens={tokens} size="lg" weight="bold" accessibilityRole="header">
        {t('chooseDepartment')}
      </AppText>
      <AppText tokens={tokens} tone="muted">
        {t('educationWarning')}
      </AppText>
      <BranchPicker
        tokens={tokens}
        value={branch}
        onChange={(id) => {
          setBranch(id);
          setSelectedBranch(id);
        }}
      />
      {error ? (
        <AppText tokens={tokens} tone="danger">
          {error}
        </AppText>
      ) : null}
      <AppButton tokens={tokens} label={t('applyDepartments')} loading={busy} disabled={busy} onPress={() => void apply()} />
    </View>
  );
}
