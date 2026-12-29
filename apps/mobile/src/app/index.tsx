import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { restoreSession } from '@/auth/session';
import { peekLegalAccepted, readLegalAccepted, readServerLegalAccepted, writeLegalAccepted } from '@/auth/legal-consent';
import { AppShell } from '@/components/shell/app-shell';
import { AppText } from '@/components/ui/app-text';
import { AuthScreen } from '@/screens/auth-screen';
import { LegalScreen } from '@/screens/legal-screen';
import { OnboardingScreen } from '@/screens/onboarding-screen';
import { useAppStore } from '@/state/app-store';
import { detectDeviceLocale } from '@/i18n/detect-device-locale';
import { readPreferences } from '@/state/preferences';
import { useAppTheme } from '@/theme/use-app-theme';
import { useCopy } from '@/i18n/use-copy';

export default function IndexScreen() {
  const { tokens } = useAppTheme();
  const { t } = useCopy();
  const onboardingComplete = useAppStore((state) => state.onboardingComplete);
  const profile = useAppStore((state) => state.profile);
  const authenticated = useAppStore((state) => state.authenticated);
  const setAuthenticated = useAppStore((state) => state.setAuthenticated);
  const setProfile = useAppStore((state) => state.setProfile);
  const setSelectedBranch = useAppStore((state) => state.setSelectedBranch);
  const completeOnboarding = useAppStore((state) => state.completeOnboarding);
  const hydratePreferences = useAppStore((state) => state.hydratePreferences);
  const setLocale = useAppStore((state) => state.setLocale);
  const [checking, setChecking] = useState(!authenticated);
  const [legalAccepted, setLegalAccepted] = useState(peekLegalAccepted);
  const [legalReady, setLegalReady] = useState(peekLegalAccepted);

  useEffect(() => {
    let cancelled = false;
    async function restore() {
      const stored = await readPreferences();
      if (stored) hydratePreferences(stored);
      else setLocale(detectDeviceLocale());
      let accepted = await readLegalAccepted();
      if (authenticated) {
        if (!accepted) {
          accepted = await readServerLegalAccepted();
          if (accepted) await writeLegalAccepted(true);
        }
        if (!cancelled) {
          setLegalAccepted(accepted);
          setLegalReady(true);
          setChecking(false);
        }
        return;
      }
      const profile = await restoreSession();
      if (cancelled) return;
      if (profile) {
        setProfile(profile);
        setAuthenticated(true);
        if (profile.branch) {
          setSelectedBranch(profile.branch);
          completeOnboarding();
        }
        if (!accepted) {
          accepted = await readServerLegalAccepted();
          if (accepted) await writeLegalAccepted(true);
        }
      }
      if (!cancelled) {
        setLegalAccepted(accepted);
        setLegalReady(true);
        setChecking(false);
      }
    }
    void restore();
    return () => {
      cancelled = true;
    };
  }, [
    authenticated,
    completeOnboarding,
    hydratePreferences,
    setAuthenticated,
    setLocale,
    setProfile,
    setSelectedBranch,
  ]);

  if (checking || !legalReady) {
    return (
      <View style={{ flex: 1, backgroundColor: tokens.bg, justifyContent: 'center', padding: 24 }}>
        <AppText tokens={tokens}>{t('authLoading')}</AppText>
      </View>
    );
  }
  if (!authenticated) {
    return <AuthScreen tokens={tokens} />;
  }
  if (!legalAccepted) {
    return <LegalScreen tokens={tokens} onAccepted={() => setLegalAccepted(true)} />;
  }
  if (!profile?.branch && !onboardingComplete) {
    return <OnboardingScreen tokens={tokens} />;
  }
  return <AppShell />;
}
