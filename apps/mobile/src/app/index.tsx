import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { restoreSession } from '@/auth/session';
import { AppShell } from '@/components/shell/app-shell';
import { AppText } from '@/components/ui/app-text';
import { AuthScreen } from '@/screens/auth-screen';
import { OnboardingScreen } from '@/screens/onboarding-screen';
import { useAppStore } from '@/state/app-store';
import { useAppTheme } from '@/theme/use-app-theme';
import { useCopy } from '@/i18n/use-copy';

export default function IndexScreen() {
  const { tokens } = useAppTheme();
  const { t } = useCopy();
  const onboardingComplete = useAppStore((state) => state.onboardingComplete);
  const authenticated = useAppStore((state) => state.authenticated);
  const setAuthenticated = useAppStore((state) => state.setAuthenticated);
  const setProfile = useAppStore((state) => state.setProfile);
  const [checking, setChecking] = useState(!authenticated);

  useEffect(() => {
    if (authenticated) {
      setChecking(false);
      return;
    }
    let cancelled = false;
    async function restore() {
      const profile = await restoreSession();
      if (cancelled) return;
      if (profile) {
        setProfile(profile);
        setAuthenticated(true);
      }
      setChecking(false);
    }
    void restore();
    return () => {
      cancelled = true;
    };
  }, [authenticated, setAuthenticated, setProfile]);

  if (!onboardingComplete) {
    return <OnboardingScreen tokens={tokens} />;
  }
  if (checking) {
    return (
      <View style={{ flex: 1, backgroundColor: tokens.bg, justifyContent: 'center', padding: 24 }}>
        <AppText tokens={tokens}>{t('authLoading')}</AppText>
      </View>
    );
  }
  if (!authenticated) {
    return <AuthScreen tokens={tokens} />;
  }
  return <AppShell />;
}
