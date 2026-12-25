import {
  authSuccessSchema,
  declaredRoles,
  profileBranches,
  radius,
  spacing,
  touchTarget,
  type DeclaredRole,
  type ProfileBranch,
  type ThemeTokens,
} from '@medsight/shared';
import { useState } from 'react';
import { Pressable, ScrollView, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { apiBase, getDeviceId, saveTokens } from '@/auth/session';
import { AppButton } from '@/components/ui/app-button';
import { AppText } from '@/components/ui/app-text';
import { useCopy } from '@/i18n/use-copy';
import { useAppStore } from '@/state/app-store';

const roleKey: Record<DeclaredRole, 'roleStudent' | 'roleWorker' | 'roleEnthusiast'> = {
  student: 'roleStudent',
  worker: 'roleWorker',
  enthusiast: 'roleEnthusiast',
};

const branchKey: Record<ProfileBranch, 'branchMedicine' | 'branchNursing' | 'branchPharmacy' | 'branchMidwifery'> = {
  medicine: 'branchMedicine',
  nursing: 'branchNursing',
  pharmacy: 'branchPharmacy',
  midwifery: 'branchMidwifery',
};

export function AuthScreen({ tokens }: { tokens: ThemeTokens }) {
  const { t } = useCopy();
  const setAuthenticated = useAppStore((state) => state.setAuthenticated);
  const setProfile = useAppStore((state) => state.setProfile);
  const [mode, setMode] = useState<'login' | 'register' | 'otp' | 'unfreeze'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [totp, setTotp] = useState('');
  const [role, setRole] = useState<DeclaredRole>('student');
  const [branch, setBranch] = useState<ProfileBranch>('nursing');
  const [adult, setAdult] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function finish(body: unknown) {
    const parsed = authSuccessSchema.safeParse(body);
    if (!parsed.success) {
      setError(t('authGenericError'));
      return;
    }
    await saveTokens(parsed.data.tokens);
    setProfile(parsed.data.profile);
    setAuthenticated(true);
  }

  async function submit() {
    setError(null);
    setBusy(true);
    const deviceId = await getDeviceId();
    try {
      if (mode === 'otp') {
        const response = await fetch(`${apiBase}/auth/otp/verify`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            phone,
            code: otp,
            deviceId,
            username,
            displayName,
            declaredRole: role,
            branch,
            adultConfirmed: adult ? true : undefined,
          }),
        });
        const body: unknown = await response.json();
        if (!response.ok) {
          setError(readError(body) ?? t('authGenericError'));
          return;
        }
        await finish(body);
        return;
      }

      if (mode === 'unfreeze') {
        const response = await fetch(`${apiBase}/auth/unfreeze`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ email, password, deviceId, totp: totp || undefined }),
        });
        const body: unknown = await response.json();
        if (!response.ok) {
          setError(readError(body) ?? t('authGenericError'));
          return;
        }
        await finish(body);
        return;
      }

      const url = mode === 'register' ? `${apiBase}/auth/register/email` : `${apiBase}/auth/login/email`;
      const payload =
        mode === 'register'
          ? { email, password, username, displayName, declaredRole: role, branch, adultConfirmed: adult, deviceId }
          : { email, password, deviceId, totp: totp || undefined };
      const response = await fetch(url, {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body: unknown = await response.json();
      if (!response.ok) {
        const message = readError(body);
        if (message === 'Hesap dondurulmuş') {
          setMode('unfreeze');
          setError(t('frozenHint'));
          return;
        }
        setError(message ?? t('authGenericError'));
        return;
      }
      await finish(body);
    } catch {
      setError(t('offlineBody'));
    } finally {
      setBusy(false);
    }
  }

  async function requestOtp() {
    setError(null);
    try {
      const response = await fetch(`${apiBase}/auth/otp/request`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ phone }),
      });
      if (!response.ok) {
        const body: unknown = await response.json();
        setError(readError(body) ?? t('authGenericError'));
      }
    } catch {
      setError(t('offlineBody'));
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: tokens.bg }}>
      <ScrollView contentContainerStyle={{ padding: spacing.xl, gap: spacing.md, maxWidth: 480, width: '100%', alignSelf: 'center' }}>
        <AppText tokens={tokens} size="xl" weight="bold" accessibilityRole="header">
          {mode === 'register' ? t('signUp') : mode === 'unfreeze' ? t('unfreezeAccount') : t('signIn')}
        </AppText>
        <AppText tokens={tokens} tone="muted">
          {t('educationWarning')}
        </AppText>
        {mode !== 'otp' ? (
          <>
            <Field tokens={tokens} label={t('email')} value={email} onChange={setEmail} autoComplete="email" />
            <Field tokens={tokens} label={t('password')} value={password} onChange={setPassword} secure autoComplete="password" />
            {mode !== 'register' ? (
              <Field tokens={tokens} label={t('totpCode')} value={totp} onChange={setTotp} autoComplete="one-time-code" />
            ) : null}
          </>
        ) : (
          <>
            <Field tokens={tokens} label={t('phone')} value={phone} onChange={setPhone} autoComplete="tel" />
            <Field tokens={tokens} label={t('otpCode')} value={otp} onChange={setOtp} autoComplete="sms-otp" />
            <AppButton tokens={tokens} variant="secondary" label={t('sendOtp')} onPress={() => void requestOtp()} />
          </>
        )}
        {mode === 'register' || mode === 'otp' ? (
          <>
            <Field tokens={tokens} label={t('username')} value={username} onChange={setUsername} autoComplete="username" />
            <Field tokens={tokens} label={t('displayName')} value={displayName} onChange={setDisplayName} autoComplete="name" />
            <AppText tokens={tokens} weight="semibold">
              {t('declaredRole')}
            </AppText>
            {declaredRoles.map((item) => (
              <Choice key={item} tokens={tokens} label={t(roleKey[item])} selected={role === item} onPress={() => setRole(item)} />
            ))}
            {profileBranches.map((item) => (
              <Choice key={item} tokens={tokens} label={t(branchKey[item])} selected={branch === item} onPress={() => setBranch(item)} />
            ))}
            <Choice tokens={tokens} label={t('adultConfirm')} selected={adult} onPress={() => setAdult((value) => !value)} />
          </>
        ) : null}
        {error ? (
          <AppText tokens={tokens} tone="danger">
            {error}
          </AppText>
        ) : null}
        {busy ? (
          <AppText tokens={tokens} tone="muted">
            {t('loading')}
          </AppText>
        ) : null}
        <AppButton
          tokens={tokens}
          label={mode === 'otp' ? t('verifyOtp') : mode === 'register' ? t('signUp') : mode === 'unfreeze' ? t('unfreezeAccount') : t('signIn')}
          onPress={() => void submit()}
        />
        <AppButton tokens={tokens} variant="secondary" label={t('signIn')} onPress={() => setMode('login')} />
        <AppButton tokens={tokens} variant="secondary" label={t('signUp')} onPress={() => setMode('register')} />
        <AppButton tokens={tokens} variant="secondary" label={t('phone')} onPress={() => setMode('otp')} />
      </ScrollView>
    </SafeAreaView>
  );
}

function readError(body: unknown): string | null {
  if (body && typeof body === 'object' && 'error' in body && typeof body.error === 'string') {
    return body.error;
  }
  return null;
}

function Field({
  tokens,
  label,
  value,
  onChange,
  secure,
  autoComplete,
}: {
  tokens: ThemeTokens;
  label: string;
  value: string;
  onChange: (value: string) => void;
  secure?: boolean;
  autoComplete?: 'email' | 'password' | 'username' | 'name' | 'tel' | 'sms-otp' | 'one-time-code';
}) {
  return (
    <TextInput
      value={value}
      onChangeText={onChange}
      placeholder={label}
      placeholderTextColor={tokens.muted}
      accessibilityLabel={label}
      secureTextEntry={secure}
      autoComplete={autoComplete}
      textContentType={
        autoComplete === 'sms-otp' || autoComplete === 'one-time-code'
          ? 'oneTimeCode'
          : autoComplete === 'password'
            ? 'password'
            : 'none'
      }
      style={{
        minHeight: touchTarget,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: tokens.border,
        backgroundColor: tokens.surface,
        color: tokens.text,
        paddingHorizontal: spacing.md,
        fontFamily: 'IBMPlexSans-Regular',
      }}
    />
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
        borderWidth: 1,
        borderColor: selected ? tokens.accent : tokens.border,
        backgroundColor: selected ? tokens.selectedBg : tokens.surface,
        justifyContent: 'center',
        paddingHorizontal: spacing.md,
      }}
    >
      <AppText tokens={tokens}>
        {selected ? `${label} · ${'✓'}` : label}
      </AppText>
    </Pressable>
  );
}
