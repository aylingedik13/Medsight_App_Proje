import {
  STAFF_SCHEMA_VERSION,
  radius,
  spacing,
  scanColleagueText,
  scanHandoverIdentity,
  staffRegions,
  formatLocaleDate,
  staffToolIds,
  touchTarget,
  type StaffRegion,
  type StaffToolId,
  type ThemeTokens,
} from '@medsight/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';

import { apiFetch } from '@/auth/session';
import { AppButton } from '@/components/ui/app-button';
import { AppText } from '@/components/ui/app-text';
import { ScreenState } from '@/components/ui/screen-state';
import { useCopy } from '@/i18n/use-copy';
import { speakOrFallback } from '@/staff/speak';
import { useAppStore } from '@/state/app-store';

type GuideItem = {
  id: string;
  title: string;
  institution: string;
  version: string;
  publishedAt: string;
  expired: boolean;
  warning: string | null;
  body: string;
};

type HandoverItem = { id: string; task: string; done: boolean };
type ColleagueItem = { id: string; kind: 'soru' | 'gorus'; text: string };
type AgendaItem = {
  id: string;
  title: string;
  kind: string;
  startsAt: string;
  sourceLabel: string;
  sourceUrl: string;
  following: boolean;
};
type CultureItem = {
  id: string;
  region: StaffRegion;
  kind: 'anamnez' | 'deyim' | 'jargon';
  phrase: string;
  meaning: string;
  pronunciation: string;
  lang: string;
};

const toolKey: Record<StaffToolId, 'staffGuides' | 'staffHandover' | 'staffColleagues' | 'staffAgenda' | 'staffCulture'> = {
  guides: 'staffGuides',
  handover: 'staffHandover',
  colleagues: 'staffColleagues',
  agenda: 'staffAgenda',
  culture: 'staffCulture',
};

const regionKey: Record<StaffRegion, 'staffRegionKaradeniz' | 'staffRegionEge' | 'staffRegionIcAnadolu' | 'staffRegionMarmara'> = {
  karadeniz: 'staffRegionKaradeniz',
  ege: 'staffRegionEge',
  ic_anadolu: 'staffRegionIcAnadolu',
  marmara: 'staffRegionMarmara',
};

export function StaffToolsScreen({ tokens }: { tokens: ThemeTokens }) {
  const { t, locale } = useCopy();
  const connection = useAppStore((state) => state.connection);
  const authenticated = useAppStore((state) => state.authenticated);
  const initialTool = useAppStore((state) => state.staffTool);
  const setRoute = useAppStore((state) => state.setRoute);
  const [tool, setTool] = useState<StaffToolId>(initialTool);
  const [toolSource, setToolSource] = useState<StaffToolId>(initialTool);
  if (initialTool !== toolSource) {
    setToolSource(initialTool);
    setTool(initialTool);
  }
  const [status, setStatus] = useState<'loading' | 'ready' | 'empty' | 'error' | 'offline'>('loading');
  const [message, setMessage] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [guides, setGuides] = useState<GuideItem[]>([]);
  const [handover, setHandover] = useState<HandoverItem[]>([]);
  const [task, setTask] = useState('');
  const [colleagues, setColleagues] = useState<ColleagueItem[]>([]);
  const [colleagueText, setColleagueText] = useState('');
  const [colleagueKind, setColleagueKind] = useState<'soru' | 'gorus'>('soru');
  const [agenda, setAgenda] = useState<AgendaItem[]>([]);
  const [region, setRegion] = useState<StaffRegion>('karadeniz');
  const [culture, setCulture] = useState<CultureItem[]>([]);
  const [speechAllowed, setSpeechAllowed] = useState(false);
  const speechAllowedRef = useRef(false);
  const [speechNote, setSpeechNote] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (connection === 'offline') {
      setStatus('offline');
      return;
    }
    if (!authenticated) {
      setStatus('error');
      setMessage(t('staffNeedLogin'));
      return;
    }
    setStatus((current) => (current === 'ready' ? 'ready' : 'loading'));
    try {
      const [guideRes, handoverRes, colleagueRes, agendaRes, cultureRes] = await Promise.all([
        apiFetch(`/staff/guides?q=${encodeURIComponent(query)}`),
        apiFetch('/staff/handover'),
        apiFetch('/staff/colleagues'),
        apiFetch('/staff/agenda'),
        apiFetch(`/staff/culture?region=${region}`),
      ]);
      if (!guideRes.ok || !handoverRes.ok || !colleagueRes.ok || !agendaRes.ok || !cultureRes.ok) {
        setStatus('error');
        return;
      }
      const guideBody = (await guideRes.json()) as { items?: GuideItem[] };
      const handoverBody = (await handoverRes.json()) as { items?: HandoverItem[] };
      const colleagueBody = (await colleagueRes.json()) as { items?: ColleagueItem[] };
      const agendaBody = (await agendaRes.json()) as { items?: AgendaItem[] };
      const cultureBody = (await cultureRes.json()) as { items?: CultureItem[] };
      setGuides(guideBody.items ?? []);
      setHandover(handoverBody.items ?? []);
      setColleagues(colleagueBody.items ?? []);
      setAgenda(agendaBody.items ?? []);
      setCulture(cultureBody.items ?? []);
      setStatus('ready');
    } catch {
      setStatus('error');
    }
  }, [authenticated, connection, query, region, t]);

  useEffect(() => {
    void Promise.resolve().then(() => load());
  }, [load]);

  async function addHandover() {
    setMessage(null);
    if (scanHandoverIdentity(task).blocked) {
      setMessage(t('staffHandoverBlocked'));
      return;
    }
    const response = await apiFetch('/staff/handover', {
      method: 'POST',
      body: JSON.stringify({ schema_version: STAFF_SCHEMA_VERSION, task }),
    });
    if (response.status === 422) {
      setMessage(t('staffHandoverBlocked'));
      return;
    }
    if (!response.ok) {
      setMessage(t('errorBody'));
      return;
    }
    setTask('');
    await load();
  }

  async function addColleague() {
    setMessage(null);
    if (scanColleagueText(colleagueText).blocked) {
      setMessage(t('staffColleagueBlocked'));
      return;
    }
    const response = await apiFetch('/staff/colleagues', {
      method: 'POST',
      body: JSON.stringify({ schema_version: STAFF_SCHEMA_VERSION, kind: colleagueKind, text: colleagueText }),
    });
    if (response.status === 422) {
      setMessage(t('staffColleagueBlocked'));
      return;
    }
    if (!response.ok) {
      setMessage(t('errorBody'));
      return;
    }
    setColleagueText('');
    await load();
  }

  function pronounce(item: CultureItem) {
    const plan = speakOrFallback({
      text: item.phrase,
      lang: item.lang,
      speechAllowed: speechAllowedRef.current,
    });
    if (plan.reason === 'denied') setSpeechNote(t('staffSpeechDenied'));
    else if (plan.reason === 'unsupported') setSpeechNote(`${t('staffSpeechFallback')} ${item.pronunciation}`);
    else setSpeechNote(item.pronunciation);
  }

  if (status !== 'ready') {
    return (
      <View style={{ flex: 1, backgroundColor: tokens.bg }}>
        <ScreenState tokens={tokens} status={status} onRetry={() => void load()} />
        {message ? (
          <AppText tokens={tokens} style={{ padding: spacing.lg }}>
            {message}
          </AppText>
        ) : null}
      </View>
    );
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: tokens.bg }} contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}>
      <AppText tokens={tokens} size="lg" weight="bold">
        {t('staffTitle')}
      </AppText>
      <AppButton tokens={tokens} variant="secondary" label={t('marketBoardLink')} onPress={() => setRoute('market')} />
      <View
        style={{
          padding: spacing.md,
          borderRadius: radius.md,
          backgroundColor: tokens.warningBg,
        }}
      >
        <AppText tokens={tokens} size="sm" weight="semibold" style={{ color: tokens.warningText }}>
          {t('educationWarning')}
        </AppText>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {staffToolIds.map((item) => (
          <Pressable
            key={item}
            accessibilityRole="button"
            accessibilityState={{ selected: tool === item }}
            accessibilityLabel={t(toolKey[item])}
            onPress={() => setTool(item)}
            style={{
              minHeight: touchTarget,
              minWidth: touchTarget,
              paddingHorizontal: spacing.md,
              borderRadius: radius.md,
              justifyContent: 'center',
              backgroundColor: tool === item ? tokens.selectedBg : tokens.surface,
            }}
          >
            <AppText tokens={tokens} weight={tool === item ? 'semibold' : 'regular'}>
              {t(toolKey[item])}
            </AppText>
          </Pressable>
        ))}
      </View>

      {tool === 'guides' ? (
        <View style={{ gap: spacing.sm }}>
          <TextInput
            accessibilityLabel={t('staffSearchGuides')}
            value={query}
            onChangeText={setQuery}
            placeholder={t('staffSearchGuides')}
            placeholderTextColor={tokens.muted}
            style={{
              minHeight: touchTarget,
              borderWidth: 1,
              borderColor: tokens.border,
              borderRadius: radius.md,
              color: tokens.text,
              paddingHorizontal: spacing.md,
            }}
          />
          {guides.length === 0 ? (
            <AppText tokens={tokens} tone="muted">
              {t('staffGuideEmpty')}
            </AppText>
          ) : (
            guides.map((guide) => (
              <View
                key={guide.id}
                style={{ backgroundColor: tokens.surface, borderRadius: radius.lg, padding: spacing.md, gap: spacing.xs }}
              >
                <AppText tokens={tokens} weight="semibold">
                  {guide.title}
                </AppText>
                <AppText tokens={tokens} size="sm">
                  {t('staffInstitution')}: {guide.institution}
                </AppText>
                <AppText tokens={tokens} size="sm">
                  {t('staffVersion')}: {guide.version} · {t('staffPublished')}: {formatLocaleDate(guide.publishedAt, locale)}
                </AppText>
                {guide.expired ? (
                  <AppText tokens={tokens} size="sm" weight="semibold" style={{ color: tokens.warningText }}>
                    ⚠ {t('staffExpired')}: {t('staffExpiredHint')}
                  </AppText>
                ) : null}
                <AppText tokens={tokens}>{guide.body}</AppText>
              </View>
            ))
          )}
        </View>
      ) : null}

      {tool === 'handover' ? (
        <View style={{ gap: spacing.sm }}>
          <AppText tokens={tokens} size="sm" tone="muted">
            {t('staffHandoverHint')}
          </AppText>
          <TextInput
            accessibilityLabel={t('staffHandoverPlaceholder')}
            value={task}
            onChangeText={setTask}
            placeholder={t('staffHandoverPlaceholder')}
            placeholderTextColor={tokens.muted}
            style={{
              minHeight: touchTarget,
              borderWidth: 1,
              borderColor: tokens.border,
              borderRadius: radius.md,
              color: tokens.text,
              paddingHorizontal: spacing.md,
            }}
          />
          <AppButton tokens={tokens} label={t('staffHandoverAdd')} onPress={() => void addHandover()} />
          {handover.length === 0 ? (
            <AppText tokens={tokens} tone="muted">
              {t('staffHandoverEmpty')}
            </AppText>
          ) : (
            handover.map((item) => (
              <AppText tokens={tokens} key={item.id}>
                {item.done ? t('staffDone') : t('staffOpen')}: {item.task}
              </AppText>
            ))
          )}
        </View>
      ) : null}

      {tool === 'colleagues' ? (
        <View style={{ gap: spacing.sm }}>
          <AppText tokens={tokens} size="sm" tone="muted">
            {t('staffColleagueHint')}
          </AppText>
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <AppButton
              tokens={tokens}
              variant={colleagueKind === 'soru' ? 'primary' : 'secondary'}
              label={t('staffColleagueQuestion')}
              onPress={() => setColleagueKind('soru')}
            />
            <AppButton
              tokens={tokens}
              variant={colleagueKind === 'gorus' ? 'primary' : 'secondary'}
              label={t('staffColleagueOpinion')}
              onPress={() => setColleagueKind('gorus')}
            />
          </View>
          <TextInput
            accessibilityLabel={t('staffColleagueHint')}
            value={colleagueText}
            onChangeText={setColleagueText}
            placeholder={t('staffColleagueHint')}
            placeholderTextColor={tokens.muted}
            style={{
              minHeight: touchTarget,
              borderWidth: 1,
              borderColor: tokens.border,
              borderRadius: radius.md,
              color: tokens.text,
              paddingHorizontal: spacing.md,
            }}
          />
          <AppButton tokens={tokens} label={t('staffColleagueSend')} onPress={() => void addColleague()} />
          {colleagues.length === 0 ? (
            <AppText tokens={tokens} tone="muted">
              {t('staffColleagueEmpty')}
            </AppText>
          ) : (
            colleagues.map((item) => (
              <AppText tokens={tokens} key={item.id}>
                {item.kind === 'soru' ? t('staffColleagueQuestion') : t('staffColleagueOpinion')}: {item.text}
              </AppText>
            ))
          )}
        </View>
      ) : null}

      {tool === 'agenda' ? (
        <View style={{ gap: spacing.sm }}>
          {agenda.length === 0 ? (
            <AppText tokens={tokens} tone="muted">
              {t('staffAgendaEmpty')}
            </AppText>
          ) : (
            agenda.map((item) => (
              <View
                key={item.id}
                style={{ backgroundColor: tokens.surface, borderRadius: radius.lg, padding: spacing.md, gap: spacing.xs }}
              >
                <AppText tokens={tokens} weight="semibold">
                  {item.title}
                </AppText>
                <AppText tokens={tokens} size="sm">
                  {item.startsAt} · {item.sourceLabel}
                </AppText>
                <AppText tokens={tokens} size="sm" tone="muted">
                  {item.sourceUrl}
                </AppText>
              </View>
            ))
          )}
        </View>
      ) : null}

      {tool === 'culture' ? (
        <View style={{ gap: spacing.sm }}>
          <AppText tokens={tokens} weight="semibold">
            {t('staffCultureRegion')}
          </AppText>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {staffRegions.map((item) => (
              <Pressable
                key={item}
                accessibilityRole="button"
                accessibilityState={{ selected: region === item }}
                accessibilityLabel={t(regionKey[item])}
                onPress={() => setRegion(item)}
                style={{
                  minHeight: touchTarget,
                  paddingHorizontal: spacing.md,
                  borderRadius: radius.md,
                  justifyContent: 'center',
                  backgroundColor: region === item ? tokens.selectedBg : tokens.surface,
                }}
              >
                <AppText tokens={tokens}>{t(regionKey[item])}</AppText>
              </Pressable>
            ))}
          </View>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: speechAllowed }}
            accessibilityLabel={t('staffSpeechAllow')}
            onPress={() =>
              setSpeechAllowed((value) => {
                const next = !value;
                speechAllowedRef.current = next;
                return next;
              })
            }
            style={{ minHeight: touchTarget, justifyContent: 'center' }}
          >
            <AppText tokens={tokens}>
              {speechAllowed ? '☑' : '☐'} {t('staffSpeechAllow')}
            </AppText>
          </Pressable>
          {culture.map((item) => (
            <View
              key={item.id}
              style={{ backgroundColor: tokens.surface, borderRadius: radius.lg, padding: spacing.md, gap: spacing.xs }}
            >
              <AppText tokens={tokens} size="sm" tone="muted">
                {item.kind === 'anamnez' ? t('staffKindAnamnez') : item.kind === 'deyim' ? t('staffKindDeyim') : t('staffKindJargon')}
              </AppText>
              <AppText tokens={tokens} weight="semibold">
                {item.phrase}
              </AppText>
              <AppText tokens={tokens}>{item.meaning}</AppText>
              <AppText tokens={tokens} size="sm">
                {item.pronunciation}
              </AppText>
              <AppButton tokens={tokens} label={t('staffSpeak')} onPress={() => pronounce(item)} />
            </View>
          ))}
          {speechNote ? <AppText tokens={tokens}>{speechNote}</AppText> : null}
        </View>
      ) : null}

      {message ? <AppText tokens={tokens}>{message}</AppText> : null}
    </ScrollView>
  );
}
