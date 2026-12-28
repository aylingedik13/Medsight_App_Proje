import {
  branchLabel,
  findBranch,
  radius,
  seedBranchCatalog,
  spacing,
  touchTarget,
  type ThemeTokens,
} from '@medsight/shared';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';

import { apiFetch } from '@/auth/session';
import { AppText } from '@/components/ui/app-text';
import { Glyph } from '@/components/ui/glyph';
import { useCopy } from '@/i18n/use-copy';
import { useDmAccess } from '@/state/dm-access';
import { useAppStore } from '@/state/app-store';

function selectedDepartmentLabel(id: string, locale: string): string {
  const item = findBranch(seedBranchCatalog, id);
  return item ? branchLabel(locale, item) : id;
}

export function ProfileScreen({ tokens }: { tokens: ThemeTokens }) {
  const { t, locale } = useCopy();
  const { width } = useWindowDimensions();
  const stackActions = width < 400;
  const profile = useAppStore((state) => state.profile);
  const setProfile = useAppStore((state) => state.setProfile);
  const setRoute = useAppStore((state) => state.setRoute);
  const openMessages = useAppStore((state) => state.openMessages);
  const dmAllowed = useDmAccess();
  const departments = useAppStore((state) => state.selectedDepartments);
  const [status, setStatus] = useState<'ready' | 'loading' | 'error' | 'offline'>('loading');
  const [poolPending, setPoolPending] = useState(0);
  const [plan, setPlan] = useState<'free' | 'pro'>('free');
  const resolvedBranch = selectedDepartmentLabel(profile?.branch ?? departments[0] ?? 'nursing', locale);
  const yearLabel = profile?.classYear ? `${resolvedBranch}-${profile.classYear}` : resolvedBranch;
  const departmentChip = departments[0] ? selectedDepartmentLabel(departments[0], locale) : null;

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setStatus('loading');
      try {
        const response = await apiFetch('/me');
        if (!response.ok) {
          if (!cancelled) setStatus('error');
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
            branch: 'branch' in body && typeof body.branch === 'string' ? body.branch : undefined,
            classYear: 'classYear' in body && typeof body.classYear === 'number' ? body.classYear : null,
            declaredRole: 'declaredRole' in body && typeof body.declaredRole === 'string' ? body.declaredRole : undefined,
            role: 'role' in body && typeof body.role === 'string' ? body.role : undefined,
            academicApproved: 'academicApproved' in body && body.academicApproved === true,
          });
        }
        try {
          const billingResponse = await apiFetch('/billing/status');
          if (billingResponse.ok) {
            const billingBody: unknown = await billingResponse.json();
            if (billingBody && typeof billingBody === 'object' && 'plan' in billingBody && billingBody.plan === 'pro') {
              if (!cancelled) setPlan('pro');
            } else if (!cancelled) {
              setPlan('free');
            }
          }
        } catch {
          if (!cancelled) setPlan('free');
        }
        try {
          const poolResponse = await apiFetch('/sigi/pool/mine');
          if (poolResponse.ok) {
            const poolBody: unknown = await poolResponse.json();
            if (poolBody && typeof poolBody === 'object' && 'pending' in poolBody && typeof poolBody.pending === 'number') {
              if (!cancelled) setPoolPending(poolBody.pending);
            }
          }
        } catch {
          if (!cancelled) setPoolPending(0);
        }
        if (!cancelled) setStatus('ready');
      } catch {
        if (!cancelled) setStatus('offline');
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [setProfile]);

  if (status === 'loading' && !profile) {
    return (
      <View style={{ padding: spacing.lg }}>
        <AppText tokens={tokens}>{t('loading')}</AppText>
      </View>
    );
  }

  if (status === 'offline' && !profile) {
    return (
      <View style={{ padding: spacing.lg, gap: spacing.md }}>
        <AppText tokens={tokens}>{t('offlineTitle')}</AppText>
        <AppText tokens={tokens}>{t('offlineBody')}</AppText>
      </View>
    );
  }

  if (status === 'error' && !profile) {
    return (
      <View style={{ padding: spacing.lg, gap: spacing.md }}>
        <AppText tokens={tokens}>{t('errorTitle')}</AppText>
        <AppText tokens={tokens}>{t('errorBody')}</AppText>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: spacing.xl }}>
      <View style={{ alignItems: 'center', paddingHorizontal: spacing.lg, paddingTop: spacing.lg, gap: spacing.sm }}>
        <AppText tokens={tokens} size="sm" weight="semibold">
          {t('educationWarning')}
        </AppText>
        {dmAllowed === false ? (
          <AppText tokens={tokens} size="sm" tone="muted" style={{ alignSelf: 'flex-end', maxWidth: 280 }}>
            {t('dmAdultOnly')}
          </AppText>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('messages')}
            onPress={() => openMessages('list')}
            style={{
              minWidth: touchTarget,
              minHeight: touchTarget,
              alignSelf: 'flex-end',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Glyph name="mail" tokens={tokens} />
          </Pressable>
        )}
        <View
          accessibilityLabel={t('profilePhoto')}
          style={{
            width: 96,
            height: 96,
            borderRadius: 48,
            backgroundColor: tokens.badgeBg,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <AppText tokens={tokens} weight="semibold" style={{ color: tokens.badgeText }}>
            {t('photoPlaceholder')}
          </AppText>
        </View>
        <AppText tokens={tokens} size="lg" weight="bold">
          {profile?.displayName ?? t('displayName')}
        </AppText>
        <AppText tokens={tokens} tone="muted">
          @{profile?.username ?? 'kullanici'}
        </AppText>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, justifyContent: 'center' }}>
          <Chip tokens={tokens} label={t('academicPending')} accent />
          <Chip tokens={tokens} label={plan === 'pro' ? t('billingPlanPro') : t('billingPlanFree')} />
          <Chip tokens={tokens} label={yearLabel} />
          {departmentChip && departmentChip !== resolvedBranch ? (
            <Chip tokens={tokens} label={departmentChip} />
          ) : null}
        </View>
        <View style={{ flexDirection: 'row', width: '100%', justifyContent: 'space-around', paddingVertical: spacing.md }}>
          <Stat tokens={tokens} value="0" label={t('followers')} />
          <Stat tokens={tokens} value="0" label={t('following')} />
          <Stat tokens={tokens} value="0" label={t('contributions')} />
        </View>
        <View
          style={{
            flexDirection: stackActions ? 'column' : 'row',
            flexWrap: 'wrap',
            gap: spacing.sm,
            width: '100%',
          }}
        >
          <OutlineAction tokens={tokens} label={t('editProfile')} onPress={() => setRoute('settings')} stacked={stackActions} />
          <OutlineAction
            tokens={tokens}
            label={t('manageVerification')}
            onPress={() => setRoute('settings')}
            stacked={stackActions}
          />
        </View>
      </View>

      <View style={{ marginTop: spacing.lg, backgroundColor: tokens.surfaceMuted, paddingHorizontal: spacing.lg, paddingVertical: spacing.md }}>
        <AppText tokens={tokens} weight="bold">
          {t('myContributions')}
        </AppText>
      </View>
      <Row tokens={tokens} label={t('myShares')} value="0" />
      <Row tokens={tokens} label={t('savedItems')} value="0" />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('poolSuggestions')}
        onPress={() => setRoute('pool')}
        style={{
          minHeight: touchTarget,
          paddingHorizontal: spacing.lg,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          backgroundColor: tokens.surface,
          borderBottomWidth: 1,
          borderBottomColor: tokens.border,
        }}
      >
        <AppText tokens={tokens}>{t('poolSuggestions')}</AppText>
        <AppText tokens={tokens} tone="muted">
          {poolPending} {t('pendingReview')}
        </AppText>
      </Pressable>
      {profile?.role === 'admin' ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('scanReviewOpen')}
          onPress={() => setRoute('scanReview')}
          style={{
            minHeight: touchTarget,
            paddingHorizontal: spacing.lg,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: tokens.surface,
            borderBottomWidth: 1,
            borderBottomColor: tokens.border,
          }}
        >
          <AppText tokens={tokens}>{t('scanReviewOpen')}</AppText>
        </Pressable>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('billingOpen')}
        onPress={() => setRoute('billing')}
        style={{
          minHeight: touchTarget,
          paddingHorizontal: spacing.lg,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          backgroundColor: tokens.surface,
          borderBottomWidth: 1,
          borderBottomColor: tokens.border,
        }}
      >
        <AppText tokens={tokens}>{t('billingOpen')}</AppText>
        <AppText tokens={tokens} tone="muted">
          ›
        </AppText>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('settingsPrivacy')}
        onPress={() => setRoute('settings')}
        style={{
          minHeight: touchTarget,
          paddingHorizontal: spacing.lg,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          backgroundColor: tokens.surface,
        }}
      >
        <AppText tokens={tokens}>{t('settingsPrivacy')}</AppText>
        <AppText tokens={tokens} tone="muted">
          ›
        </AppText>
      </Pressable>
      <AppText tokens={tokens} tone="muted" size="sm" style={{ padding: spacing.lg }}>
        {t('laterSocial')}
      </AppText>
    </ScrollView>
  );
}

function OutlineAction({
  tokens,
  label,
  onPress,
  stacked,
}: {
  tokens: ThemeTokens;
  label: string;
  onPress: () => void;
  stacked: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={{
        flexGrow: 1,
        flexBasis: stacked ? undefined : 140,
        width: stacked ? '100%' : undefined,
        minHeight: touchTarget,
        borderRadius: radius.pill,
        borderWidth: 1,
        borderColor: tokens.accent,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm,
      }}
    >
      <AppText tokens={tokens} tone="accent" weight="semibold" style={{ textAlign: 'center' }}>
        {label}
      </AppText>
    </Pressable>
  );
}

function Chip({ tokens, label, accent }: { tokens: ThemeTokens; label: string; accent?: boolean }) {
  return (
    <View
      style={{
        borderRadius: radius.pill,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.xs,
        backgroundColor: accent ? tokens.badgeBg : tokens.surfaceMuted,
      }}
    >
      <AppText tokens={tokens} size="sm" weight="semibold" style={{ color: accent ? tokens.badgeText : tokens.text }}>
        {label}
      </AppText>
    </View>
  );
}

function Stat({ tokens, value, label }: { tokens: ThemeTokens; value: string; label: string }) {
  return (
    <View style={{ alignItems: 'center', minWidth: 72 }}>
      <AppText tokens={tokens} size="lg" weight="bold" tabular>
        {value}
      </AppText>
      <AppText tokens={tokens} tone="muted" size="sm">
        {label}
      </AppText>
    </View>
  );
}

function Row({ tokens, label, value }: { tokens: ThemeTokens; label: string; value: string }) {
  return (
    <View
      style={{
        minHeight: touchTarget,
        paddingHorizontal: spacing.lg,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: tokens.surface,
        borderBottomWidth: 1,
        borderBottomColor: tokens.border,
      }}
    >
      <AppText tokens={tokens}>{label}</AppText>
      <AppText tokens={tokens} tone="muted">
        {value}
      </AppText>
    </View>
  );
}
