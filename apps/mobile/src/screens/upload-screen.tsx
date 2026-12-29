import { spacing, type ThemeTokens } from '@medsight/shared';
import { useEffect, useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';

import { apiFetch, getDeviceId } from '@/auth/session';
import { AppButton } from '@/components/ui/app-button';
import { AppText } from '@/components/ui/app-text';
import { ScreenState } from '@/components/ui/screen-state';
import { useCopy } from '@/i18n/use-copy';
import { useAppStore } from '@/state/app-store';
import { pickAndPrepare, readPendingPickerAsset } from '@/upload/pick-and-prepare';
import { prepareNativeImage, type PreparedUpload } from '@/upload/prepare-image';

export function UploadScreen({ tokens }: { tokens: ThemeTokens }) {
  const { t } = useCopy();
  const status = useAppStore((state) => state.screenStatus);
  const setScreenStatus = useAppStore((state) => state.setScreenStatus);
  const [prepared, setPrepared] = useState<PreparedUpload | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [license, setLicense] = useState('cc-by');
  const [sourceUrl, setSourceUrl] = useState('https://example.org/kaynak');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function recoverPending() {
      const pending = await readPendingPickerAsset();
      if (cancelled) return;
      if (pending === 'failed') {
        setMessage(t('photoAddFailed'));
        return;
      }
      if (!pending) return;
      try {
        const preparedPending = await prepareNativeImage(pending.uri, pending.width, pending.height);
        if (!cancelled) setPrepared(preparedPending);
      } catch {
        if (!cancelled) setMessage(t('photoAddFailed'));
      }
    }
    void recoverPending();
    return () => {
      cancelled = true;
    };
  }, [t]);

  if (status !== 'ready') {
    return <ScreenState tokens={tokens} status={status} onRetry={() => setScreenStatus('ready')} />;
  }

  async function choose(capture: boolean) {
    setMessage(null);
    try {
      setBusy(true);
      const next = await pickAndPrepare(capture);
      if (next === 'denied') {
        setMessage(t('permissionDenied'));
        return;
      }
      if (next === 'failed') {
        setMessage(t('photoAddFailed'));
        return;
      }
      if (next) {
        setPrepared(next);
      }
    } catch {
      setMessage(t('photoAddFailed'));
    } finally {
      setBusy(false);
    }
  }

  async function submit(visibility: 'private' | 'public') {
    if (!prepared) return;
    setBusy(true);
    setMessage(null);
    try {
      const deviceId = await getDeviceId();
      const uploaded = await apiFetch('/uploads', {
        method: 'POST',
        headers: { 'x-device-id': deviceId },
        body: JSON.stringify({
          schema_version: 1,
          filename: prepared.filename,
          mime: prepared.mime,
          contentBase64: prepared.contentBase64,
        }),
      });
      if (uploaded.status === 429) {
        setMessage(t('rateLimited'));
        return;
      }
      if (!uploaded.ok) {
        setMessage(t('uploadBlocked'));
        return;
      }
      const body = (await uploaded.json()) as { uploadId: string };
      const published = await apiFetch('/publish', {
        method: 'POST',
        headers: { 'x-device-id': deviceId },
        body: JSON.stringify({
          schema_version: 1,
          uploadId: body.uploadId,
          visibility,
          ...(visibility === 'public' ? { license, sourceUrl } : {}),
        }),
      });
      if (published.status === 402) {
        setMessage(t('paidCapReached'));
        return;
      }
      if (!published.ok) {
        setMessage(t('uploadBlocked'));
        return;
      }
      setMessage(t('uploadReady'));
    } catch {
      setScreenStatus('offline');
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}>
      <AppText tokens={tokens} size="lg" weight="bold" accessibilityRole="header">
        {t('uploadTitle')}
      </AppText>
      <AppText tokens={tokens} size="sm" weight="semibold">
        {t('educationWarning')}
      </AppText>
      <AppText tokens={tokens} tone="muted">
        {t('uploadHint')}
      </AppText>
      {busy ? <AppText tokens={tokens}>{t('preparingFile')}</AppText> : null}
      {!prepared && !busy ? (
        <AppText tokens={tokens} tone="muted">
          {t('emptyTitle')}
        </AppText>
      ) : null}
      {prepared ? (
        <AppText tokens={tokens}>
          {prepared.filename}
          {prepared.width && prepared.height ? ` · ${prepared.width}×${prepared.height}` : ''}
        </AppText>
      ) : null}
      <View style={{ gap: spacing.sm }}>
        <AppButton tokens={tokens} label={t('pickGallery')} onPress={() => void choose(false)} />
        <AppButton tokens={tokens} variant="secondary" label={t('pickCamera')} onPress={() => void choose(true)} />
      </View>
      <TextInput
        accessibilityLabel={t('licenseLabel')}
        value={license}
        onChangeText={setLicense}
        placeholder={t('licenseLabel')}
        placeholderTextColor={tokens.muted}
        style={{
          minHeight: 44,
          borderWidth: 1,
          borderColor: tokens.border,
          borderRadius: 12,
          paddingHorizontal: 12,
          color: tokens.text,
        }}
      />
      <TextInput
        accessibilityLabel={t('sourceLabel')}
        value={sourceUrl}
        onChangeText={setSourceUrl}
        placeholder={t('sourceLabel')}
        placeholderTextColor={tokens.muted}
        style={{
          minHeight: 44,
          borderWidth: 1,
          borderColor: tokens.border,
          borderRadius: 12,
          paddingHorizontal: 12,
          color: tokens.text,
        }}
      />
      <AppButton tokens={tokens} label={t('uploadPrivate')} onPress={() => void submit('private')} />
      <AppButton tokens={tokens} variant="secondary" label={t('uploadPublic')} onPress={() => void submit('public')} />
      {message ? (
        <AppText tokens={tokens} accessibilityLiveRegion="polite">
          {message}
        </AppText>
      ) : null}
    </ScrollView>
  );
}
