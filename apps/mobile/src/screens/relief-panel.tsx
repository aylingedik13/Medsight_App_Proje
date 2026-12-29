import {
  radius,
  spacing,
  touchTarget,
  type ReliefScene,
  type ThemeTokens,
} from '@medsight/shared';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { apiFetch } from '@/auth/session';
import { AppButton } from '@/components/ui/app-button';
import { AppText } from '@/components/ui/app-text';
import { useCopy } from '@/i18n/use-copy';
import { useAppStore } from '@/state/app-store';
import { pickAndPrepare } from '@/upload/pick-and-prepare';
import { pickLectureFile } from '@/upload/pick-document';

type ReliefJobView = {
  id: string;
  status: string;
  error?: string;
  reason?: string;
  scene?: ReliefScene;
};

export function ReliefPanel({ tokens }: { tokens: ThemeTokens }) {
  const { t, locale } = useCopy();
  const connection = useAppStore((state) => state.connection);
  const [job, setJob] = useState<ReliefJobView | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  function reasonMessage(reason?: string): string {
    if (reason === 'low_confidence') return t('reliefLowConfidence');
    if (reason === 'face') return t('reliefFace');
    if (reason === 'pii' || reason === 'uncertain') return t('reliefPii');
    if (reason === 'quota') return t('reliefQuota');
    if (reason === 'cost_cap') return t('reliefCostCap');
    if (reason === 'timeout') return t('reliefTimeout');
    if (reason === 'cancelled') return t('reliefCancelled');
    return t('reliefFailed');
  }

  async function poll(jobId: string, cancelled: boolean) {
    try {
      const response = await apiFetch(`/relief/jobs/${jobId}`);
      if (!response.ok || cancelled || !mounted.current) return;
      const body: unknown = await response.json();
      if (!isJob(body) || cancelled || !mounted.current) return;
      setJob(body);
      if (body.status === 'done') setMessage(t('reliefReady'));
      if (body.status === 'cancelled') setMessage(t('reliefCancelled'));
      if (body.status === 'timeout') setMessage(t('reliefTimeout'));
      if (body.status === 'failed') setMessage(reasonMessage(body.reason));
    } catch {
      if (!cancelled && mounted.current) setMessage(t('reliefFailed'));
    }
  }

  useEffect(() => {
    if (!job || (job.status !== 'queued' && job.status !== 'running')) {
      return;
    }
    let cancelled = false;
    const timer = setInterval(() => {
      void poll(job.id, cancelled);
    }, 400);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [job]);

  async function startFromImage(capture: boolean) {
    if (connection === 'offline') {
      setMessage(t('offlineBanner'));
      return;
    }
    setBusy(true);
    try {
      const picked = await pickAndPrepare(capture);
      if (picked === 'denied' || !picked) {
        setBusy(false);
        return;
      }
      if (picked === 'failed') {
        setBusy(false);
        setMessage(t('photoAddFailed'));
        return;
      }
      await enqueue({
        filename: picked.filename,
        mime: picked.mime,
        contentBase64: picked.contentBase64,
        source: capture ? 'camera' : 'gallery',
      });
    } catch {
      setMessage(t('reliefFailed'));
    } finally {
      if (mounted.current) setBusy(false);
    }
  }

  async function startFromPdf() {
    if (connection === 'offline') {
      setMessage(t('offlineBanner'));
      return;
    }
    setBusy(true);
    try {
      const picked = await pickLectureFile();
      if (!picked || picked === 'denied' || picked === 'too_large' || picked === 'unsupported') {
        if (picked === 'too_large' || picked === 'unsupported') setMessage(t('reliefFailed'));
        setBusy(false);
        return;
      }
      if (picked.mime !== 'application/pdf') {
        setMessage(t('reliefFailed'));
        setBusy(false);
        return;
      }
      await enqueue({
        filename: picked.filename,
        mime: 'application/pdf',
        contentBase64: picked.contentBase64,
        source: 'pdf',
      });
    } catch {
      setMessage(t('reliefFailed'));
    } finally {
      if (mounted.current) setBusy(false);
    }
  }

  async function enqueue(payload: {
    filename: string;
    mime: 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf';
    contentBase64: string;
    source: 'camera' | 'gallery' | 'pdf';
  }) {
    const response = await apiFetch('/relief/jobs', {
      method: 'POST',
      body: JSON.stringify({ schema_version: 1, ...payload }),
    });
    const body: unknown = await response.json();
    if (response.status === 429) {
      setMessage(t('reliefQuota'));
      return;
    }
    if (response.status === 402) {
      setMessage(t('reliefCostCap'));
      return;
    }
    if (!response.ok || !isJob(body)) {
      setMessage(t('reliefFailed'));
      return;
    }
    setJob(body);
    setMessage(t('reliefQueued'));
  }

  async function cancelJob() {
    if (!job) return;
    try {
      const response = await apiFetch(`/relief/jobs/${job.id}/cancel`, { method: 'POST' });
      if (response.ok) {
        setJob({ ...job, status: 'cancelled' });
        setMessage(t('reliefCancelled'));
      }
    } catch {
      setMessage(t('reliefFailed'));
    }
  }

  const scene = job?.status === 'done' ? job.scene : undefined;

  return (
    <View style={{ gap: spacing.sm }}>
      <AppText tokens={tokens} weight="semibold" accessibilityRole="header">
        {t('reliefTitle')}
      </AppText>
      <AppText tokens={tokens} size="sm">
        {t('reliefHint')}
      </AppText>
      <AppText tokens={tokens} size="sm" weight="semibold">
        {t('reliefNotAnatomy')}
      </AppText>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        <AppButton tokens={tokens} label={t('reliefCamera')} onPress={() => void startFromImage(true)} />
        <AppButton tokens={tokens} variant="secondary" label={t('reliefGallery')} onPress={() => void startFromImage(false)} />
        <AppButton tokens={tokens} variant="secondary" label={t('reliefPdf')} onPress={() => void startFromPdf()} />
      </View>
      {busy || job?.status === 'queued' || job?.status === 'running' ? (
        <AppText tokens={tokens} size="sm" accessibilityLiveRegion="polite">
          {job?.status === 'running' ? t('reliefRunning') : t('reliefQueued')}
        </AppText>
      ) : null}
      {job && (job.status === 'queued' || job.status === 'running') ? (
        <AppButton tokens={tokens} variant="secondary" label={t('reliefCancel')} onPress={() => void cancelJob()} />
      ) : null}
      {!job && !message ? (
        <AppText tokens={tokens} size="sm" tone="muted">
          {t('reliefEmpty')}
        </AppText>
      ) : null}
      {scene ? (
        <View
          accessibilityLabel={`${t('reliefTitle')}. ${t('reliefNotAnatomy')}`}
          style={{
            backgroundColor: tokens.cardMedia,
            borderRadius: radius.lg,
            padding: spacing.md,
            gap: spacing.sm,
          }}
        >
          <AppText tokens={tokens} weight="semibold">
            {locale === 'en' ? scene.labelEn : scene.labelTr}
          </AppText>
          <AppText tokens={tokens} size="sm">
            {t('reliefConfidence')}: {scene.confidence} · {t('reliefRatio')}: {scene.ratio}
          </AppText>
          <View style={{ gap: 2 }}>
            {scene.grid.map((row, rowIndex) => (
              <View key={`r-${rowIndex}`} style={{ flexDirection: 'row', gap: 2 }}>
                {row.map((cell, colIndex) => (
                  <View
                    key={`c-${rowIndex}-${colIndex}`}
                    style={{
                      flex: 1,
                      minHeight: touchTarget / 2,
                      borderRadius: radius.sm,
                      backgroundColor: tokens.accentSoft,
                      opacity: 0.35 + cell * 0.65,
                    }}
                  />
                ))}
              </View>
            ))}
          </View>
        </View>
      ) : null}
      {message ? (
        <AppText tokens={tokens} size="sm" accessibilityLiveRegion="polite">
          {message}
        </AppText>
      ) : null}
      {connection === 'offline' ? (
        <AppText tokens={tokens} size="sm" tone="muted">
          {t('offlineBanner')}
        </AppText>
      ) : null}
    </View>
  );
}

function isJob(value: unknown): value is ReliefJobView {
  return Boolean(value && typeof value === 'object' && 'id' in value && 'status' in value);
}
