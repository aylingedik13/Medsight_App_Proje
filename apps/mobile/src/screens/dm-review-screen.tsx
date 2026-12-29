import { radius, spacing, touchTarget, type ThemeTokens } from '@medsight/shared';
import { useCallback, useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, View } from 'react-native';

import { apiFetch } from '@/auth/session';
import { AppButton } from '@/components/ui/app-button';
import { AppText } from '@/components/ui/app-text';
import { ScreenState } from '@/components/ui/screen-state';
import { useCopy } from '@/i18n/use-copy';
import { useAppStore } from '@/state/app-store';

type ReportRow = {
  id: string;
  threadId: string;
  messageId: string | null;
  reporter: string;
  reason: string;
  createdAt: number;
};

type ReportDetail = {
  report: ReportRow;
  message: { id: string; text: string; mediaId: string | null; fromId?: string } | null;
  media: { id: string; filename: string; mime: string; status: string; ownerId?: string } | null;
};

export function DmReviewScreen({ tokens }: { tokens: ThemeTokens }) {
  const { t } = useCopy();
  const setRoute = useAppStore((state) => state.setRoute);
  const profile = useAppStore((state) => state.profile);
  const [status, setStatus] = useState<'loading' | 'ready' | 'empty' | 'error' | 'offline'>('loading');
  const [allowed, setAllowed] = useState(false);
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [detail, setDetail] = useState<ReportDetail | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setStatus('loading');
    try {
      const me = await apiFetch('/me');
      const meBody: unknown = await me.json();
      const admin =
        Platform.OS === 'web' &&
        meBody &&
        typeof meBody === 'object' &&
        'role' in meBody &&
        meBody.role === 'admin' &&
        'totpEnabled' in meBody &&
        meBody.totpEnabled === true;
      setAllowed(Boolean(admin));
      if (!admin) {
        setStatus('ready');
        return;
      }
      const response = await apiFetch('/admin/dm/reports');
      if (response.status === 403) {
        setAllowed(false);
        setStatus('ready');
        return;
      }
      if (!response.ok) {
        setStatus('error');
        return;
      }
      const body: unknown = await response.json();
      const rows =
        body && typeof body === 'object' && 'reports' in body && Array.isArray(body.reports)
          ? (body.reports as ReportRow[])
          : [];
      setReports(rows);
      setStatus(rows.length === 0 ? 'empty' : 'ready');
    } catch {
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => load());
  }, [load]);

  async function openReport(id: string) {
    setNotice(null);
    const response = await apiFetch(`/admin/dm/reports/${id}`);
    if (!response.ok) {
      setNotice(t('dmAdminForbidden'));
      return;
    }
    const body: unknown = await response.json();
    if (body && typeof body === 'object' && 'report' in body) {
      setDetail(body as ReportDetail);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: tokens.bg }}>
      <View
        style={{
          minHeight: 56,
          paddingHorizontal: spacing.md,
          flexDirection: 'row',
          alignItems: 'center',
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('back')}
          onPress={() => setRoute('settings')}
          style={{ minWidth: touchTarget, minHeight: touchTarget, justifyContent: 'center' }}
        >
          <AppText tokens={tokens}>‹</AppText>
        </Pressable>
        <AppText tokens={tokens} size="lg" weight="bold" style={{ flex: 1, textAlign: 'center' }}>
          {t('dmAdminReports')}
        </AppText>
      </View>
      {status === 'loading' || status === 'error' || status === 'offline' ? (
        <ScreenState tokens={tokens} status={status} onRetry={() => void load()} />
      ) : !allowed || profile?.role !== 'admin' ? (
        <View style={{ padding: spacing.lg }}>
          <AppText tokens={tokens}>{t('dmAdminForbidden')}</AppText>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: spacing.md, gap: spacing.sm }}>
          <AppText tokens={tokens} size="sm" tone="muted">
            {t('dmAdminOnlyReported')}
          </AppText>
          {reports.map((item) => (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              onPress={() => void openReport(item.id)}
              style={{
                minHeight: touchTarget,
                padding: spacing.md,
                borderRadius: radius.lg,
                backgroundColor: tokens.surface,
                gap: spacing.xs,
              }}
            >
              <AppText tokens={tokens} weight="semibold">
                {item.reason}
              </AppText>
              <AppText tokens={tokens} size="sm" tone="muted">
                {item.reporter}
              </AppText>
            </Pressable>
          ))}
          {detail ? (
            <View style={{ gap: spacing.sm, padding: spacing.md, backgroundColor: tokens.surface, borderRadius: radius.lg }}>
              <AppText tokens={tokens}>{detail.message?.text ?? t('dmAdminOnlyReported')}</AppText>
              {detail.media ? (
                <AppText tokens={tokens} size="sm">
                  {detail.media.filename}
                </AppText>
              ) : null}
              <AppButton
                tokens={tokens}
                variant="secondary"
                label={t('dmAdminRestrict')}
                onPress={() => {
                  const userId = detail.message?.fromId ?? detail.media?.ownerId;
                  if (!userId) return;
                  void apiFetch('/admin/dm/restrict', {
                    method: 'POST',
                    body: JSON.stringify({ schema_version: 1, userId }),
                  }).then(async (response) => {
                    if (!response.ok) setNotice(t('dmAdminForbidden'));
                  });
                }}
              />
            </View>
          ) : null}
          {notice ? <AppText tokens={tokens}>{notice}</AppText> : null}
          <AppButton tokens={tokens} variant="secondary" label={t('back')} onPress={() => setRoute('settings')} />
        </ScrollView>
      )}
    </View>
  );
}
