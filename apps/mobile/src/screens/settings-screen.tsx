import {
  declaredRoles,
  languageCatalog,
  radius,
  spacing,
  touchTarget,
  type BranchRecord,
  type BranchSuggestion,
  type DeclaredRole,
  type ThemeTokens,
  TOTP_REJECTED,
} from '@medsight/shared';
import { useEffect, useState } from 'react';
import { Image, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';

import { apiBase, apiFetch, clearTokens, probeApiHealth, saveTokens } from '@/auth/session';
import { getNotesVault, wipeNotesVault } from '@/vault/runtime';
import { BranchPicker } from '@/components/branch-picker';
import { AppButton } from '@/components/ui/app-button';
import { AppText } from '@/components/ui/app-text';
import { ScreenState } from '@/components/ui/screen-state';
import { useCopy } from '@/i18n/use-copy';
import { useAppStore } from '@/state/app-store';
import {
  formatLastDevError,
  getLastDevError,
  getLastDevStep,
  recordDevError,
  subscribeDevError,
} from '@/state/dev-error';

type SessionItem = { id: string; deviceId: string; current: boolean; revoked: boolean };

export function SettingsScreen({
  tokens,
  showDevTools = typeof __DEV__ !== 'undefined' && __DEV__,
}: {
  tokens: ThemeTokens;
  showDevTools?: boolean;
}) {
  const { t } = useCopy();
  const profile = useAppStore((state) => state.profile);
  const setProfile = useAppStore((state) => state.setProfile);
  const setAuthenticated = useAppStore((state) => state.setAuthenticated);
  const setRoute = useAppStore((state) => state.setRoute);
  const sigiAdminUpload = useAppStore((state) => state.sigiAdminUpload);
  const setSigiAdminUpload = useAppStore((state) => state.setSigiAdminUpload);
  const locale = useAppStore((state) => state.locale);
  const setLocale = useAppStore((state) => state.setLocale);
  const themePreference = useAppStore((state) => state.themePreference);
  const setThemePreference = useAppStore((state) => state.setThemePreference);
  const fontScale = useAppStore((state) => state.fontScale);
  const setFontScale = useAppStore((state) => state.setFontScale);
  const sigiReplyLocale = useAppStore((state) => state.sigiReplyLocale);
  const setSigiReplyLocale = useAppStore((state) => state.setSigiReplyLocale);
  const quietHours = useAppStore((state) => state.quietHours);
  const setQuietHours = useAppStore((state) => state.setQuietHours);
  const openRadarTarget = useAppStore((state) => state.openRadarTarget);
  const [dmReadReceipts, setDmReadReceipts] = useState(true);
  const [dmTyping, setDmTyping] = useState(true);
  const [dmNotify, setDmNotify] = useState(true);
  const [dmHide, setDmHide] = useState(true);
  const [newsEnabled, setNewsEnabled] = useState(true);
  const [opportunityEnabled, setOpportunityEnabled] = useState(true);
  const [notifyPermission, setNotifyPermission] = useState<'unknown' | 'granted' | 'denied'>('unknown');
  const [calendarPermission, setCalendarPermission] = useState<'unknown' | 'granted' | 'denied'>('unknown');
  const [mockNotes, setMockNotes] = useState<
    Array<{ id: string; itemId: string; channel: 'news' | 'opportunity'; route: 'news' | 'opportunities'; title: string }>
  >([]);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [displayName, setDisplayName] = useState(profile?.displayName ?? '');
  const [username, setUsername] = useState(profile?.username ?? '');
  const [role, setRole] = useState<DeclaredRole>((profile?.declaredRole as DeclaredRole) ?? 'student');
  const [branch, setBranch] = useState<string>(profile?.branch ?? 'nursing');
  const [branchCatalog, setBranchCatalog] = useState<BranchRecord[]>([]);
  const [suggestions, setSuggestions] = useState<BranchSuggestion[]>([]);
  const [classYear, setClassYear] = useState(profile?.classYear ? String(profile.classYear) : '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [totpSecret, setTotpSecret] = useState<string | null>(null);
  const [totpQr, setTotpQr] = useState<string | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [totpNotice, setTotpNotice] = useState<string | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [status, setStatus] = useState<'ready' | 'loading' | 'error' | 'offline'>('loading');
  const [reloadKey, setReloadKey] = useState(0);
  const [backupBlob, setBackupBlob] = useState('');
  const [confirmRestore, setConfirmRestore] = useState(false);
  const [devProbe, setDevProbe] = useState<string | null>(null);
  const [lastDevError, setLastDevError] = useState(formatLastDevError(getLastDevError()));
  const [lastDevStep, setLastDevStep] = useState(getLastDevStep());
  const [retryAction, setRetryAction] = useState<(() => void) | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [cost, setCost] = useState<{
    spentTodayUsd: number;
    spentMonthUsd: number;
    capUsd: number;
    killSwitch: boolean;
    alerts: Array<{ threshold: number }>;
    activeUsers?: number;
    monthlyCostPerActiveUserUsd?: number;
    suggestedPriceUsd?: number;
  } | null>(null);

  useEffect(() => {
    return subscribeDevError(() => {
      setLastDevError(formatLastDevError(getLastDevError()));
      setLastDevStep(getLastDevStep());
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const response = await apiFetch('/auth/sessions');
        if (!response.ok) {
          if (!cancelled) setStatus('error');
          return;
        }
        const body: unknown = await response.json();
        if (body && typeof body === 'object' && 'sessions' in body && Array.isArray(body.sessions)) {
          setSessions(body.sessions.filter(isSessionItem));
        }
        if (profile?.role === 'admin' && Platform.OS === 'web') {
          const costResponse = await apiFetch('/admin/cost');
          if (costResponse.ok) {
            const costBody: unknown = await costResponse.json();
            if (isCost(costBody) && !cancelled) setCost(costBody);
          }
          const catalogResponse = await apiFetch('/branches?all=1');
          const suggestionResponse = await apiFetch('/branches/suggestions');
          if (catalogResponse.ok) {
            const catalogBody: unknown = await catalogResponse.json();
            if (catalogBody && typeof catalogBody === 'object' && 'branches' in catalogBody && Array.isArray(catalogBody.branches)) {
              setBranchCatalog(catalogBody.branches.filter(isBranchRecord));
            }
          }
          if (suggestionResponse.ok) {
            const suggestionBody: unknown = await suggestionResponse.json();
            if (
              suggestionBody &&
              typeof suggestionBody === 'object' &&
              'suggestions' in suggestionBody &&
              Array.isArray(suggestionBody.suggestions)
            ) {
              setSuggestions(suggestionBody.suggestions.filter(isSuggestion));
            }
          }
        }
        const dmResponse = await apiFetch('/dm/settings');
        if (dmResponse.ok) {
          const dmBody: unknown = await dmResponse.json();
          if (dmBody && typeof dmBody === 'object' && !cancelled) {
            if ('readReceipts' in dmBody && typeof dmBody.readReceipts === 'boolean') setDmReadReceipts(dmBody.readReceipts);
            if ('typingIndicator' in dmBody && typeof dmBody.typingIndicator === 'boolean') setDmTyping(dmBody.typingIndicator);
            if ('notifications' in dmBody && typeof dmBody.notifications === 'boolean') setDmNotify(dmBody.notifications);
            if ('hideNotificationContent' in dmBody && typeof dmBody.hideNotificationContent === 'boolean') {
              setDmHide(dmBody.hideNotificationContent);
            }
          }
        }
        const prefsResponse = await apiFetch('/radar/prefs');
        if (prefsResponse.ok) {
          const prefsBody: unknown = await prefsResponse.json();
          if (isRadarPrefs(prefsBody) && !cancelled) {
            setNewsEnabled(prefsBody.newsEnabled);
            setOpportunityEnabled(prefsBody.opportunityEnabled);
            setNotifyPermission(prefsBody.notifyPermission);
            setCalendarPermission(prefsBody.calendarPermission);
            if (typeof prefsBody.quietHours === 'boolean') setQuietHours(prefsBody.quietHours);
          }
        }
        const inboxResponse = await apiFetch('/radar/notifications');
        if (inboxResponse.ok) {
          const inboxBody: unknown = await inboxResponse.json();
          if (inboxBody && typeof inboxBody === 'object' && 'items' in inboxBody && Array.isArray(inboxBody.items) && !cancelled) {
            setMockNotes(inboxBody.items.filter(isMockNotification));
          }
        }
        if (!cancelled) setStatus('ready');
      } catch (error) {
        recordDevError('settings_load', error);
        if (!cancelled) setStatus('offline');
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  async function saveProfile() {
    setError(null);
    setProfileError(null);
    setRetryAction(null);
    const year = classYear.trim() ? Number(classYear) : undefined;
    try {
      const response = await apiFetch('/me', {
        method: 'PATCH',
        body: JSON.stringify({
          displayName,
          username,
          declaredRole: role,
          branch,
          ...(year ? { classYear: year } : {}),
        }),
      });
      const body: unknown = await response.json();
      if (!response.ok) {
        const message = readError(body) ?? t('profileSaveFailed');
        recordDevError('profile_save', Object.assign(new Error(message), { name: String(response.status) }));
        setProfileError(message);
        setError(message);
        setRetryAction(() => () => void saveProfile());
        return;
      }
      if (body && typeof body === 'object' && 'displayName' in body && 'username' in body) {
        setProfile({
          displayName: String(body.displayName),
          username: String(body.username),
          branch: 'branch' in body ? String(body.branch) : branch,
          classYear: 'classYear' in body && typeof body.classYear === 'number' ? body.classYear : year ?? null,
          declaredRole: role,
          academicApproved: 'academicApproved' in body && body.academicApproved === true,
        });
        setMessage(t('saveProfile'));
      }
    } catch (error) {
      recordDevError('profile_save', error);
      setProfileError(t('profileSaveFailed'));
      setError(t('profileSaveFailed'));
      setRetryAction(() => () => void saveProfile());
    }
  }

  async function changePassword() {
    setError(null);
    setRetryAction(null);
    try {
      const response = await apiFetch('/auth/password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const body: unknown = await response.json();
      if (!response.ok) {
        const message = readError(body) ?? t('settingsSaveFailed');
        recordDevError('password_save', Object.assign(new Error(message), { name: String(response.status) }));
        setError(message);
        setRetryAction(() => () => void changePassword());
        return;
      }
      await persistTokens(body);
      setMessage(t('changePassword'));
    } catch (error) {
      recordDevError('password_save', error);
      setError(t('settingsSaveFailed'));
      setRetryAction(() => () => void changePassword());
    }
  }

  async function startTotp() {
    setError(null);
    setRetryAction(null);
    try {
      const response = await apiFetch('/auth/2fa/setup', { method: 'POST' });
      const body: unknown = await response.json();
      if (
        !response.ok ||
        !body ||
        typeof body !== 'object' ||
        !('secret' in body) ||
        typeof body.secret !== 'string' ||
        !('qrDataUrl' in body) ||
        typeof body.qrDataUrl !== 'string'
      ) {
        const message = readError(body) ?? t('settingsSaveFailed');
        recordDevError('totp_setup', Object.assign(new Error(message), { name: String(response.status) }));
        setError(message);
        setRetryAction(() => () => void startTotp());
        return;
      }
      setTotpSecret(body.secret);
      setTotpQr(body.qrDataUrl);
      setTotpCode('');
      setTotpNotice(null);
    } catch (error) {
      recordDevError('totp_setup', error);
      setError(t('settingsSaveFailed'));
      setRetryAction(() => () => void startTotp());
    }
  }

  async function enableTotp() {
    setError(null);
    setTotpNotice(null);
    setRetryAction(null);
    try {
      const response = await apiFetch(
        '/auth/2fa/enable',
        {
          method: 'POST',
          body: JSON.stringify({ code: totpCode }),
        },
        8000,
        { refreshOn401: false },
      );
      const body: unknown = await response.json();
      if (!response.ok) {
        const rejected = response.status === 401 && readError(body) === TOTP_REJECTED;
        const message = rejected ? t('totpInvalid') : (readError(body) ?? t('settingsSaveFailed'));
        recordDevError('totp_enable', Object.assign(new Error(message), { name: String(response.status) }));
        setTotpNotice(message);
        if (!rejected) {
          setError(message);
          setRetryAction(() => () => void enableTotp());
        }
        return;
      }
      await persistTokens(body);
      setTotpNotice(t('totpEnabled'));
      if (body && typeof body === 'object' && 'recoveryCodes' in body && Array.isArray(body.recoveryCodes)) {
        setRecoveryCodes(body.recoveryCodes.filter((item): item is string => typeof item === 'string'));
      }
    } catch (error) {
      recordDevError('totp_enable', error);
      setError(t('settingsSaveFailed'));
      setRetryAction(() => () => void enableTotp());
    }
  }

  async function requestPhone() {
    setError(null);
    setRetryAction(null);
    try {
      const response = await apiFetch('/auth/phone/request', {
        method: 'POST',
        body: JSON.stringify({ phone }),
      });
      if (!response.ok) {
        const body: unknown = await response.json();
        const message = readError(body) ?? t('settingsSaveFailed');
        recordDevError('phone_request', Object.assign(new Error(message), { name: String(response.status) }));
        setError(message);
        setRetryAction(() => () => void requestPhone());
      }
    } catch (error) {
      recordDevError('phone_request', error);
      setError(t('settingsSaveFailed'));
      setRetryAction(() => () => void requestPhone());
    }
  }

  async function confirmPhone() {
    setError(null);
    setRetryAction(null);
    try {
      const response = await apiFetch('/auth/phone/confirm', {
        method: 'POST',
        body: JSON.stringify({ phone, code: otp }),
      });
      const body: unknown = await response.json();
      if (!response.ok) {
        const message = readError(body) ?? t('settingsSaveFailed');
        recordDevError('phone_save', Object.assign(new Error(message), { name: String(response.status) }));
        setError(message);
        setRetryAction(() => () => void confirmPhone());
        return;
      }
      await persistTokens(body);
      setMessage(t('changePhone'));
    } catch (error) {
      recordDevError('phone_save', error);
      setError(t('settingsSaveFailed'));
      setRetryAction(() => () => void confirmPhone());
    }
  }

  async function revoke(id: string) {
    await apiFetch(`/auth/sessions/${id}`, { method: 'DELETE' });
    setSessions((items) => items.map((item) => (item.id === id ? { ...item, revoked: true } : item)));
  }

  async function leave() {
    await wipeNotesVault();
    await clearTokens();
    setAuthenticated(false);
    setProfile(null);
    useAppStore.setState({ onboardingComplete: false, selectedDepartments: [] });
    setRoute('home');
  }

  async function saveRadarPrefs(next: { newsEnabled?: boolean; opportunityEnabled?: boolean; quietHours?: boolean }) {
    setError(null);
    setRetryAction(null);
    const payload = {
      schema_version: 1 as const,
      newsEnabled: next.newsEnabled ?? newsEnabled,
      opportunityEnabled: next.opportunityEnabled ?? opportunityEnabled,
      notifyPermission,
      calendarPermission,
      quietHours: next.quietHours ?? quietHours,
      timeZone: 'Europe/Istanbul',
    };
    try {
      const response = await apiFetch('/radar/prefs', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        recordDevError('radar_prefs', Object.assign(new Error(t('settingsSaveFailed')), { name: String(response.status) }));
        setError(t('settingsSaveFailed'));
        setRetryAction(() => () => void saveRadarPrefs(next));
        return;
      }
      setNewsEnabled(payload.newsEnabled);
      setOpportunityEnabled(payload.opportunityEnabled);
    } catch (error) {
      recordDevError('radar_prefs', error);
      setError(t('settingsSaveFailed'));
      setRetryAction(() => () => void saveRadarPrefs(next));
    }
  }

  return (
    <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl }}>
      <AppText tokens={tokens} size="lg" weight="bold" accessibilityRole="header">
        {t('settings')}
      </AppText>
      <AppText tokens={tokens} size="sm" weight="semibold">
        {t('educationWarning')}
      </AppText>
      {status === 'loading' || status === 'offline' || status === 'error' ? (
        <ScreenState
          tokens={tokens}
          status={status}
          onRetry={() => {
            setStatus('loading');
            setReloadKey((value) => value + 1);
          }}
        />
      ) : null}
      <AppText tokens={tokens} weight="semibold">
        {t('settingsAppearance')}
      </AppText>
      <AppButton
        tokens={tokens}
        variant={themePreference === 'light' ? 'primary' : 'secondary'}
        label={t('themeLight')}
        onPress={() => setThemePreference('light')}
      />
      <AppButton
        tokens={tokens}
        variant={themePreference === 'dark' ? 'primary' : 'secondary'}
        label={t('themeDark')}
        onPress={() => setThemePreference('dark')}
      />
      <AppButton
        tokens={tokens}
        variant={themePreference === 'system' ? 'primary' : 'secondary'}
        label={t('themeSystem')}
        onPress={() => setThemePreference('system')}
      />
      <AppButton
        tokens={tokens}
        variant={fontScale === 1 ? 'primary' : 'secondary'}
        label={t('fontSizeNormal')}
        onPress={() => setFontScale(1)}
      />
      <AppButton
        tokens={tokens}
        variant={fontScale === 1.25 ? 'primary' : 'secondary'}
        label={t('fontSizeLarge')}
        onPress={() => setFontScale(1.25)}
      />
      <AppButton
        tokens={tokens}
        variant={fontScale === 1.5 ? 'primary' : 'secondary'}
        label={t('fontSizeXLarge')}
        onPress={() => setFontScale(1.5)}
      />
      <AppButton
        tokens={tokens}
        variant={fontScale === 2 ? 'primary' : 'secondary'}
        label={t('fontSizeMax')}
        onPress={() => setFontScale(2)}
      />
      <AppText tokens={tokens} weight="semibold">
        {t('settingsLanguage')}
      </AppText>
      <AppText tokens={tokens} size="sm" tone="muted">
        {t('appLanguage')}
      </AppText>
      {languageCatalog.some((item) => item.id === locale && item.status === 'experimental') ? (
        <AppText tokens={tokens} size="sm">
          {t('languageExperimental')}
        </AppText>
      ) : null}
      {languageCatalog.map((item) => {
        const planned = item.status === 'planned';
        const label = item.id === 'tr' ? t('languageNameTr') : item.id === 'en' ? t('languageNameEn') : (item.nativeName ?? item.id);
        return (
          <AppButton
            key={`app-${item.id}`}
            tokens={tokens}
            variant={!planned && locale === item.id ? 'primary' : 'secondary'}
            label={planned ? `${label} · ${t('languageSoon')}` : label}
            disabled={planned}
            onPress={() => {
              if (item.id === 'tr' || item.id === 'en') setLocale(item.id);
            }}
          />
        );
      })}
      <AppText tokens={tokens} size="sm" tone="muted">
        {t('sigiReplyLanguage')}
      </AppText>
      <AppButton
        tokens={tokens}
        variant={sigiReplyLocale === 'tr' ? 'primary' : 'secondary'}
        label={t('languageNameTr')}
        onPress={() => setSigiReplyLocale('tr')}
      />
      <AppButton
        tokens={tokens}
        variant={sigiReplyLocale === 'en' ? 'primary' : 'secondary'}
        label={t('languageNameEn')}
        onPress={() => setSigiReplyLocale('en')}
      />
      <AppText tokens={tokens} weight="semibold">
        {t('settingsNotifications')}
      </AppText>
      <AppButton
        tokens={tokens}
        variant={newsEnabled ? 'primary' : 'secondary'}
        label={`${t('radarPrefsNews')}: ${newsEnabled ? t('selected') : t('notSelected')}`}
        onPress={() => void saveRadarPrefs({ newsEnabled: !newsEnabled })}
      />
      <AppButton
        tokens={tokens}
        variant={opportunityEnabled ? 'primary' : 'secondary'}
        label={`${t('radarPrefsOpp')}: ${opportunityEnabled ? t('selected') : t('notSelected')}`}
        onPress={() => void saveRadarPrefs({ opportunityEnabled: !opportunityEnabled })}
      />
      <AppButton
        tokens={tokens}
        variant={quietHours ? 'primary' : 'secondary'}
        label={quietHours ? t('quietHoursNight') : t('quietHoursOff')}
        onPress={() => {
          const next = !quietHours;
          setQuietHours(next);
          void saveRadarPrefs({ quietHours: next });
        }}
      />
      {notifyPermission === 'denied' ? (
        <AppText tokens={tokens} size="sm">
          {t('radarPermissionOff')}
        </AppText>
      ) : null}
      <AppText tokens={tokens} size="sm" tone="muted">
        {t('radarMockPushNote')}
      </AppText>
      <AppText tokens={tokens} weight="semibold">
        {t('radarMockInbox')}
      </AppText>
      {mockNotes.map((note) => (
        <Pressable
          key={note.id}
          accessibilityRole="button"
          accessibilityLabel={note.channel === 'news' ? t('radarOpenNewsItem') : t('radarOpenOppItem')}
          onPress={() => openRadarTarget(note.route, note.itemId)}
          style={{
            minHeight: touchTarget,
            borderWidth: 1,
            borderColor: tokens.border,
            borderRadius: radius.md,
            padding: spacing.md,
            backgroundColor: tokens.surface,
            gap: spacing.xs,
          }}
        >
          <AppText tokens={tokens} size="sm" tone="muted">
            {note.channel === 'news' ? t('radarChannelNews') : t('radarChannelOpp')}
          </AppText>
          <AppText tokens={tokens}>{note.title}</AppText>
        </Pressable>
      ))}
      <AppText tokens={tokens} weight="semibold">
        {t('settingsPrivacySection')}
      </AppText>
      <AppButton
        tokens={tokens}
        variant="secondary"
        label={`${t('dmSettingsRead')}: ${dmReadReceipts ? t('selected') : t('notSelected')}`}
        onPress={() => {
          const next = !dmReadReceipts;
          setDmReadReceipts(next);
          void apiFetch('/dm/settings', {
            method: 'PUT',
            body: JSON.stringify({
              schema_version: 1,
              readReceipts: next,
              typingIndicator: dmTyping,
              notifications: dmNotify,
              hideNotificationContent: dmHide,
            }),
          });
        }}
      />
      <AppButton
        tokens={tokens}
        variant="secondary"
        label={`${t('dmSettingsTyping')}: ${dmTyping ? t('selected') : t('notSelected')}`}
        onPress={() => {
          const next = !dmTyping;
          setDmTyping(next);
          void apiFetch('/dm/settings', {
            method: 'PUT',
            body: JSON.stringify({
              schema_version: 1,
              readReceipts: dmReadReceipts,
              typingIndicator: next,
              notifications: dmNotify,
              hideNotificationContent: dmHide,
            }),
          });
        }}
      />
      <AppButton
        tokens={tokens}
        variant="secondary"
        label={`${t('dmSettingsNotify')}: ${dmNotify ? t('selected') : t('notSelected')}`}
        onPress={() => {
          const next = !dmNotify;
          setDmNotify(next);
          void apiFetch('/dm/settings', {
            method: 'PUT',
            body: JSON.stringify({
              schema_version: 1,
              readReceipts: dmReadReceipts,
              typingIndicator: dmTyping,
              notifications: next,
              hideNotificationContent: dmHide,
            }),
          });
        }}
      />
      <AppButton
        tokens={tokens}
        variant="secondary"
        label={`${t('dmSettingsHide')}: ${dmHide ? t('selected') : t('notSelected')}`}
        onPress={() => {
          const next = !dmHide;
          setDmHide(next);
          void apiFetch('/dm/settings', {
            method: 'PUT',
            body: JSON.stringify({
              schema_version: 1,
              readReceipts: dmReadReceipts,
              typingIndicator: dmTyping,
              notifications: dmNotify,
              hideNotificationContent: next,
            }),
          });
        }}
      />
      <AppButton
        tokens={tokens}
        variant="secondary"
        label={`${t('sigiAdminUploadToggle')}: ${sigiAdminUpload ? t('selected') : t('notSelected')}`}
        onPress={() => setSigiAdminUpload(!sigiAdminUpload)}
      />
      <AppButton tokens={tokens} variant="secondary" label={t('legalOpen')} onPress={() => setRoute('legal')} />
      <AppButton
        tokens={tokens}
        variant="secondary"
        label={t('backupExport')}
        onPress={() => {
          void (async () => {
            try {
              const vault = await getNotesVault();
              setBackupBlob(await vault.exportBackup());
              setMessage(t('backupExported'));
            } catch (error) {
              recordDevError('vault_open', error);
              setError(t('backupFailed'));
              setRetryAction(null);
            }
          })();
        }}
      />
      {backupBlob ? (
        <AppText tokens={tokens} size="sm" tone="muted">
          {backupBlob.slice(0, 24)}…
        </AppText>
      ) : null}
      <Field tokens={tokens} label={t('backupPaste')} value={backupBlob} onChange={setBackupBlob} />
      {confirmRestore ? (
        <>
          <AppText tokens={tokens}>{t('backupRestoreConfirm')}</AppText>
          <AppButton
            tokens={tokens}
            label={t('backupRestore')}
            onPress={() => {
              void (async () => {
                try {
                  const vault = await getNotesVault();
                  await vault.restoreBackup(backupBlob);
                  setConfirmRestore(false);
                  setMessage(t('backupRestored'));
                } catch (error) {
                  recordDevError('vault_open', error);
                  setError(t('backupFailed'));
                }
              })();
            }}
          />
        </>
      ) : (
        <AppButton tokens={tokens} variant="secondary" label={t('backupRestore')} onPress={() => setConfirmRestore(true)} />
      )}

      <AppText tokens={tokens} weight="semibold">
        {t('settingsAccount')}
      </AppText>
      <Field tokens={tokens} label={t('displayName')} value={displayName} onChange={setDisplayName} />
      <Field tokens={tokens} label={t('username')} value={username} onChange={setUsername} />
      <Field tokens={tokens} label={t('classYear')} value={classYear} onChange={setClassYear} />
      {declaredRoles.map((item) => (
        <Choice key={item} tokens={tokens} label={t(roleLabel[item])} selected={role === item} onPress={() => setRole(item)} />
      ))}
      <BranchPicker tokens={tokens} value={branch} onChange={setBranch} />
      <AppButton tokens={tokens} label={t('saveProfile')} onPress={() => void saveProfile()} />
      {profileError ? (
        <>
          <AppText tokens={tokens} tone="danger" accessibilityLiveRegion="polite">
            {profileError}
          </AppText>
          <AppButton tokens={tokens} variant="secondary" label={t('retry')} onPress={() => void saveProfile()} />
        </>
      ) : null}
      {showDevTools ? (
        <View style={{ gap: spacing.sm }}>
          <AppText tokens={tokens} weight="semibold">
            {t('devInfoTitle')}
          </AppText>
          <AppText tokens={tokens} size="sm">
            {t('devApiBase')}: {apiBase}
          </AppText>
          <AppButton
            tokens={tokens}
            variant="secondary"
            label={t('devProbeHealth')}
            onPress={() => {
              void probeApiHealth().then((result) => {
                if (result.ok) {
                  setDevProbe(`${t('devProbeOk')} · ${result.status}`);
                  return;
                }
                if (result.kind === 'timeout') {
                  setDevProbe(t('devProbeTimeout'));
                  return;
                }
                if (result.kind === 'http') {
                  setDevProbe(`${t('devProbeHttp')} · ${result.status ?? ''}`.trim());
                  return;
                }
                setDevProbe(t('devProbeNetwork'));
              });
            }}
          />
          {devProbe ? (
            <AppText tokens={tokens} size="sm" accessibilityLiveRegion="polite">
              {devProbe}
            </AppText>
          ) : null}
          <AppText tokens={tokens} size="sm" accessibilityLiveRegion="polite">
            {t('devLastStep')}: {lastDevStep ?? '—'}
          </AppText>
          <AppText tokens={tokens} size="sm" accessibilityLiveRegion="polite">
            {t('devLastError')}: {lastDevError ?? '—'}
          </AppText>
        </View>
      ) : null}
      {profile?.role === 'admin' && Platform.OS === 'web' ? (
        <AppButton tokens={tokens} variant="secondary" label={t('dmAdminReports')} onPress={() => setRoute('dmReview')} />
      ) : null}
      {profile?.role === 'admin' && Platform.OS === 'web' ? (
        <View style={{ gap: spacing.sm }}>
          <AppText tokens={tokens} weight="semibold">
            {t('branchAdminTitle')}
          </AppText>
          <AppText tokens={tokens} tone="muted">
            {t('branchAdminHint')}
          </AppText>
          {suggestions.map((item) => (
            <View key={item.id} style={{ gap: spacing.sm }}>
              <AppText tokens={tokens}>
                {item.name} · {t('branchPending')}
              </AppText>
              <AppButton
                tokens={tokens}
                label={t('branchApprove')}
                onPress={() => {
                  void apiFetch('/branches/suggestions/review', {
                    method: 'POST',
                    body: JSON.stringify({ schema_version: 1, suggestionId: item.id, decision: 'onayli' }),
                  }).then(() => setSuggestions((current) => current.filter((entry) => entry.id !== item.id)));
                }}
              />
              <AppButton
                tokens={tokens}
                variant="secondary"
                label={t('branchReject')}
                onPress={() => {
                  void apiFetch('/branches/suggestions/review', {
                    method: 'POST',
                    body: JSON.stringify({ schema_version: 1, suggestionId: item.id, decision: 'reddedildi' }),
                  }).then(() => setSuggestions((current) => current.filter((entry) => entry.id !== item.id)));
                }}
              />
            </View>
          ))}
          {branchCatalog.map((item) => (
            <AppButton
              key={item.id}
              tokens={tokens}
              variant="secondary"
              label={`${item.nameTr} · ${item.active ? t('branchDeactivate') : t('branchActivate')}`}
              onPress={() => {
                void apiFetch(`/branches/${item.id}`, {
                  method: 'PATCH',
                  body: JSON.stringify({ schema_version: 1, active: !item.active }),
                }).then(async (response) => {
                  if (!response.ok) return;
                  setBranchCatalog((current) =>
                    current.map((entry) => (entry.id === item.id ? { ...entry, active: !entry.active } : entry)),
                  );
                });
              }}
            />
          ))}
        </View>
      ) : null}

      <Field tokens={tokens} label={t('currentPassword')} value={currentPassword} onChange={setCurrentPassword} secure />
      <Field tokens={tokens} label={t('newPassword')} value={newPassword} onChange={setNewPassword} secure />
      <AppButton tokens={tokens} variant="secondary" label={t('changePassword')} onPress={() => void changePassword()} />

      <AppButton tokens={tokens} variant="secondary" label={t('enable2fa')} onPress={() => void startTotp()} />
      {totpSecret ? (
        <>
          <AppText tokens={tokens} tone="muted">
            {t('totpQrHint')}
          </AppText>
          {totpQr ? (
            <Image
              source={{ uri: totpQr }}
              accessibilityLabel={t('totpQrLabel')}
              style={{ width: 196, height: 196, backgroundColor: tokens.qrBg, alignSelf: 'center' }}
            />
          ) : null}
          <AppText tokens={tokens} selectable>
            {t('totpSecretLabel')}: {totpSecret}
          </AppText>
          <AppText tokens={tokens} tone="muted">
            {t('totpResetHint')}
          </AppText>
          <Field tokens={tokens} label={t('totpCode')} value={totpCode} onChange={setTotpCode} />
          <AppButton tokens={tokens} label={t('confirmTotp')} onPress={() => void enableTotp()} />
          {totpNotice ? (
            <AppText tokens={tokens} tone={totpNotice === t('totpEnabled') ? 'muted' : 'danger'}>
              {totpNotice}
            </AppText>
          ) : null}
        </>
      ) : null}
      {recoveryCodes.length > 0 ? (
        <>
          <AppText tokens={tokens}>{t('recoveryCodesTitle')}</AppText>
          {recoveryCodes.map((code) => (
            <AppText key={code} tokens={tokens}>
              {code}
            </AppText>
          ))}
        </>
      ) : null}

      <Field tokens={tokens} label={t('newPhone')} value={phone} onChange={setPhone} />
      <AppButton tokens={tokens} variant="secondary" label={t('sendOtp')} onPress={() => void requestPhone()} />
      <Field tokens={tokens} label={t('otpCode')} value={otp} onChange={setOtp} />
      <AppButton tokens={tokens} variant="secondary" label={t('changePhone')} onPress={() => void confirmPhone()} />

      <AppText tokens={tokens} weight="semibold">
        {t('sessions')}
      </AppText>
      {sessions.length === 0 && status === 'ready' ? (
        <AppText tokens={tokens} tone="muted">
          {t('emptyBody')}
        </AppText>
      ) : null}
      {sessions.map((session) => (
        <View
          key={session.id}
          style={{
            minHeight: touchTarget,
            borderWidth: 1,
            borderColor: tokens.border,
            borderRadius: radius.md,
            padding: spacing.md,
            gap: spacing.sm,
          }}
        >
          <AppText tokens={tokens}>
            {session.deviceId}
            {session.current ? ` · ${t('currentSession')}` : ''}
          </AppText>
          {!session.revoked ? (
            <AppButton tokens={tokens} variant="secondary" label={t('revokeSession')} onPress={() => void revoke(session.id)} />
          ) : null}
        </View>
      ))}

      <AppButton
        tokens={tokens}
        variant="secondary"
        label={t('logout')}
        onPress={() => {
          void apiFetch('/auth/logout', { method: 'POST' }).finally(() => {
            void leave();
          });
        }}
      />
      <AppButton
        tokens={tokens}
        variant="secondary"
        label={t('logoutAll')}
        onPress={() => {
          void apiFetch('/auth/logout-all', { method: 'POST' }).finally(() => {
            void leave();
          });
        }}
      />
      <AppButton
        tokens={tokens}
        variant="secondary"
        label={t('freezeAccount')}
        onPress={() => {
          void apiFetch('/me/freeze', { method: 'POST' }).finally(() => {
            void leave();
          });
        }}
      />
      {!confirmDelete ? (
        <AppButton tokens={tokens} variant="danger" label={t('deleteAccount')} onPress={() => setConfirmDelete(true)} />
      ) : (
        <>
          <AppText tokens={tokens}>{t('deleteConfirm')}</AppText>
          <AppButton
            tokens={tokens}
            variant="danger"
            label={t('deleteAccount')}
            onPress={() => {
              void apiFetch('/me/delete-request', {
                method: 'POST',
                body: JSON.stringify({ confirmed: true, acknowledgeGraceDays: 30 }),
              }).then(() => {
                void leave();
              });
            }}
          />
          <AppButton tokens={tokens} variant="secondary" label={t('cancel')} onPress={() => setConfirmDelete(false)} />
        </>
      )}
      <AppText tokens={tokens} weight="semibold">
        {t('settingsPro')}
      </AppText>
      <AppButton tokens={tokens} variant="secondary" label={t('billingOpen')} onPress={() => setRoute('billing')} />
      {profile?.role === 'admin' && Platform.OS === 'web' && cost ? (
        <View style={{ gap: spacing.xs, backgroundColor: tokens.surface, borderRadius: radius.lg, padding: spacing.md }}>
          <AppText tokens={tokens} weight="bold">
            {t('costDashboardTitle')}
          </AppText>
          <AppText tokens={tokens}>
            {t('costSpentToday')}: {cost.spentTodayUsd} USD
          </AppText>
          <AppText tokens={tokens}>
            {t('costSpentMonth')}: {cost.spentMonthUsd} USD
          </AppText>
          <AppText tokens={tokens}>
            {t('costCap')}: {cost.capUsd} USD
          </AppText>
          <AppText tokens={tokens}>
            {t('costKillSwitch')}: {cost.killSwitch ? t('costKillOn') : t('costKillOff')}
          </AppText>
          <AppText tokens={tokens}>
            {t('costAlerts')}: {cost.alerts.map((item) => `%${item.threshold}`).join(', ') || '—'}
          </AppText>
          {typeof cost.activeUsers === 'number' ? (
            <AppText tokens={tokens}>
              {t('costActiveUsers')}: {cost.activeUsers}
            </AppText>
          ) : null}
          {typeof cost.monthlyCostPerActiveUserUsd === 'number' ? (
            <AppText tokens={tokens}>
              {t('costPerActiveUser')}: {cost.monthlyCostPerActiveUserUsd} USD
            </AppText>
          ) : null}
          {typeof cost.suggestedPriceUsd === 'number' ? (
            <AppText tokens={tokens}>
              {t('costSuggestedPrice')}: {cost.suggestedPriceUsd} USD
            </AppText>
          ) : null}
          <AppText tokens={tokens} size="sm" tone="muted">
            {t('costPricingNote')}
          </AppText>
        </View>
      ) : null}
      {error ? (
        <AppText tokens={tokens} tone="danger">
          {error}
        </AppText>
      ) : null}
      {retryAction ? (
        <AppButton tokens={tokens} variant="secondary" label={t('retry')} onPress={() => retryAction()} />
      ) : null}
      {message ? (
        <AppText tokens={tokens} tone="muted">
          {message}
        </AppText>
      ) : null}
      <AppText tokens={tokens} weight="semibold">
        {t('settingsAbout')}
      </AppText>
      <AppText tokens={tokens} size="sm" tone="muted">
        {t('educationWarning')}
      </AppText>
    </ScrollView>
  );
}

const roleLabel: Record<DeclaredRole, 'roleStudent' | 'roleWorker' | 'roleEnthusiast'> = {
  student: 'roleStudent',
  worker: 'roleWorker',
  enthusiast: 'roleEnthusiast',
};

function isBranchRecord(value: unknown): value is BranchRecord {
  return Boolean(
    value &&
      typeof value === 'object' &&
      'id' in value &&
      'nameTr' in value &&
      'nameEn' in value &&
      'category' in value &&
      'active' in value &&
      typeof value.id === 'string' &&
      typeof value.nameTr === 'string' &&
      typeof value.nameEn === 'string' &&
      typeof value.category === 'string' &&
      typeof value.active === 'boolean',
  );
}

function isSuggestion(value: unknown): value is BranchSuggestion {
  return Boolean(
    value &&
      typeof value === 'object' &&
      'id' in value &&
      'name' in value &&
      'category' in value &&
      'status' in value &&
      typeof value.id === 'string' &&
      typeof value.name === 'string',
  );
}

async function persistTokens(body: unknown) {
  if (
    body &&
    typeof body === 'object' &&
    'tokens' in body &&
    body.tokens &&
    typeof body.tokens === 'object' &&
    'accessToken' in body.tokens &&
    'refreshToken' in body.tokens &&
    typeof body.tokens.accessToken === 'string' &&
    typeof body.tokens.refreshToken === 'string'
  ) {
    await saveTokens({ accessToken: body.tokens.accessToken, refreshToken: body.tokens.refreshToken });
  }
}

function isSessionItem(value: unknown): value is SessionItem {
  return Boolean(
    value &&
      typeof value === 'object' &&
      'id' in value &&
      'deviceId' in value &&
      'current' in value &&
      'revoked' in value &&
      typeof value.id === 'string' &&
      typeof value.deviceId === 'string' &&
      typeof value.current === 'boolean' &&
      typeof value.revoked === 'boolean',
  );
}

function isRadarPrefs(value: unknown): value is {
  newsEnabled: boolean;
  opportunityEnabled: boolean;
  notifyPermission: 'unknown' | 'granted' | 'denied';
  calendarPermission: 'unknown' | 'granted' | 'denied';
  quietHours?: boolean;
} {
  return Boolean(
    value &&
      typeof value === 'object' &&
      'newsEnabled' in value &&
      'opportunityEnabled' in value &&
      'notifyPermission' in value &&
      'calendarPermission' in value &&
      typeof value.newsEnabled === 'boolean' &&
      typeof value.opportunityEnabled === 'boolean',
  );
}

function isMockNotification(value: unknown): value is {
  id: string;
  itemId: string;
  channel: 'news' | 'opportunity';
  route: 'news' | 'opportunities';
  title: string;
} {
  return Boolean(
    value &&
      typeof value === 'object' &&
      'id' in value &&
      'itemId' in value &&
      'channel' in value &&
      'route' in value &&
      'title' in value &&
      typeof value.id === 'string' &&
      typeof value.itemId === 'string' &&
      (value.channel === 'news' || value.channel === 'opportunity') &&
      (value.route === 'news' || value.route === 'opportunities') &&
      typeof value.title === 'string',
  );
}

function isCost(value: unknown): value is {
  spentTodayUsd: number;
  spentMonthUsd: number;
  capUsd: number;
  killSwitch: boolean;
  alerts: Array<{ threshold: number }>;
} {
  return Boolean(
    value &&
      typeof value === 'object' &&
      'spentTodayUsd' in value &&
      'spentMonthUsd' in value &&
      'capUsd' in value &&
      'killSwitch' in value &&
      'alerts' in value &&
      Array.isArray(value.alerts),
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
}: {
  tokens: ThemeTokens;
  label: string;
  value: string;
  onChange: (value: string) => void;
  secure?: boolean;
}) {
  return (
    <TextInput
      value={value}
      onChangeText={onChange}
      placeholder={label}
      placeholderTextColor={tokens.muted}
      accessibilityLabel={label}
      secureTextEntry={secure}
      style={{
        minHeight: touchTarget,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: tokens.border,
        backgroundColor: tokens.surface,
        color: tokens.text,
        paddingHorizontal: spacing.md,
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
      <AppText tokens={tokens}>{label}</AppText>
    </Pressable>
  );
}
