import { resolveLegalTexts, spacing, type ThemeTokens } from '@medsight/shared';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { apiFetch } from '@/auth/session';
import { AppButton } from '@/components/ui/app-button';
import { AppText } from '@/components/ui/app-text';
import { useCopy } from '@/i18n/use-copy';
import { writeLegalAccepted } from '@/auth/legal-consent';
import { useAppStore } from '@/state/app-store';

export function LegalScreen({
  tokens,
  onAccepted,
  showTitle = true,
}: {
  tokens: ThemeTokens;
  onAccepted?: () => void;
  showTitle?: boolean;
}) {
  const { t, locale } = useCopy();
  const setRoute = useAppStore((state) => state.setRoute);
  const [privacy, setPrivacy] = useState(false);
  const [consent, setConsent] = useState(false);
  const [terms, setTerms] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const legal = resolveLegalTexts(locale);
  const texts = legal.texts;

  async function accept() {
    if (!privacy || !consent || !terms) {
      setMessage(t('legalNeedAccept'));
      return;
    }
    try {
      const response = await apiFetch('/legal/consent', {
        method: 'POST',
        body: JSON.stringify({
          schema_version: 1,
          privacyAccepted: true,
          consentAccepted: true,
          termsAccepted: true,
        }),
      });
      if (!response.ok && response.status !== 401) {
        setMessage(t('errorBody'));
        return;
      }
    } catch {
      // Yerel onay, sunucu yokken de akışı kilitlemez; metinler yine gösterilir.
    }
    await writeLegalAccepted(true);
    onAccepted?.();
    setRoute('home');
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: tokens.bg }}>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}>
        {showTitle ? (
          <AppText tokens={tokens} size="lg" weight="bold" accessibilityRole="header">
            {t('legalTitle')}
          </AppText>
        ) : null}
        <AppText tokens={tokens} size="sm" weight="semibold">
          {t('educationWarning')}
        </AppText>
        <View style={{ padding: spacing.md, borderRadius: 12, backgroundColor: tokens.warningBg }}>
          <AppText tokens={tokens} size="sm" style={{ color: tokens.warningText }}>
            {t('legalPendingLawyer')}
          </AppText>
        </View>
        {legal.usedOriginal ? <AppText tokens={tokens}>{t('legalOriginalNote')}</AppText> : null}
        <LegalBlock tokens={tokens} title={t('legalPrivacy')} body={texts.privacy} checked={privacy} onToggle={() => setPrivacy((value) => !value)} acceptLabel={t('legalAccept')} />
        <LegalBlock tokens={tokens} title={t('legalConsent')} body={texts.consent} checked={consent} onToggle={() => setConsent((value) => !value)} acceptLabel={t('legalAccept')} />
        <LegalBlock tokens={tokens} title={t('legalTerms')} body={texts.terms} checked={terms} onToggle={() => setTerms((value) => !value)} acceptLabel={t('legalAccept')} />
        {message ? <AppText tokens={tokens}>{message}</AppText> : null}
        <AppButton tokens={tokens} label={t('continue')} onPress={() => void accept()} />
      </ScrollView>
    </SafeAreaView>
  );
}

function LegalBlock({
  tokens,
  title,
  body,
  checked,
  onToggle,
  acceptLabel,
}: {
  tokens: ThemeTokens;
  title: string;
  body: string;
  checked: boolean;
  onToggle: () => void;
  acceptLabel: string;
}) {
  return (
    <View style={{ gap: spacing.sm, backgroundColor: tokens.surface, borderRadius: 16, padding: spacing.md }}>
      <AppText tokens={tokens} weight="bold">
        {title}
      </AppText>
      <AppText tokens={tokens}>{body}</AppText>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        accessibilityLabel={`${title}: ${acceptLabel}`}
        onPress={onToggle}
        style={{ minHeight: 44, justifyContent: 'center' }}
      >
        <AppText tokens={tokens} weight="semibold">
          {checked ? `✓ ${acceptLabel}` : acceptLabel}
        </AppText>
      </Pressable>
    </View>
  );
}
