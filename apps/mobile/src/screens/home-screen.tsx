import {
  branchLabel,
  feedChips,
  findBranch,
  seedBranchCatalog,
  feedListResponseSchema,
  feedStoriesResponseSchema,
  radius,
  spacing,
  touchTarget,
  type FeedChipId,
  type FeedKind,
  type FeedPostView,
  type FeedStoryView,
  type ListingCondition,
  type MessageKey,
  type ThemeTokens,
} from '@medsight/shared';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Image, Pressable, ScrollView, TextInput, View } from 'react-native';

import { apiFetch } from '@/auth/session';
import { AppButton } from '@/components/ui/app-button';
import { AppText } from '@/components/ui/app-text';
import { ScreenState } from '@/components/ui/screen-state';
import { useCopy } from '@/i18n/use-copy';
import { useAppStore } from '@/state/app-store';
import { pickAndPrepare } from '@/upload/pick-and-prepare';
import { keepDraft } from '@/vault/drafts';
import {
  BlockScreen,
  ListingComposer,
  ListingMessageComposer,
  ReportScreen,
} from '@/screens/share-panels';

const chipKey: Record<FeedChipId, 'chipAll' | 'chipFollowing' | 'chipCase' | 'chipAnimation' | 'chipArticle'> = {
  all: 'chipAll',
  following: 'chipFollowing',
  case: 'chipCase',
  animation: 'chipAnimation',
  article: 'chipArticle',
};

const kindKey: Record<FeedKind, MessageKey> = {
  case: 'chipCase',
  animation: 'chipAnimation',
  article: 'chipArticle',
  text: 'chipAll',
};

const reportKeys: Array<{ category: string; key: MessageKey }> = [
  { category: 'spam_fraud', key: 'feedReportSpam' },
  { category: 'pii', key: 'feedReportPii' },
  { category: 'misleading_health', key: 'feedReportHealth' },
  { category: 'harassment', key: 'feedReportHarass' },
  { category: 'banned_product', key: 'feedReportBanned' },
];

export function HomeScreen({ tokens }: { tokens: ThemeTokens }) {
  const { t } = useCopy();
  const chip = useAppStore((state) => state.feedChip);
  const setFeedChip = useAppStore((state) => state.setFeedChip);
  const openStaffTool = useAppStore((state) => state.openStaffTool);
  const status = useAppStore((state) => state.screenStatus);
  const setScreenStatus = useAppStore((state) => state.setScreenStatus);
  const connection = useAppStore((state) => state.connection);
  const authenticated = useAppStore((state) => state.authenticated);
  const profile = useAppStore((state) => state.profile);
  const [posts, setPosts] = useState<FeedPostView[]>([]);
  const [stories, setStories] = useState<FeedStoryView[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [message, setMessage] = useState<string | null>(null);
  const [composeOpen, setComposeOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [kind, setKind] = useState<FeedKind>('article');
  const [consent, setConsent] = useState(false);
  const [uploadId, setUploadId] = useState<string | null>(null);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [openComments, setOpenComments] = useState<
    Record<string, Array<{ id: string; text: string; author?: { id: string } }>>
  >({});
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [mediaUri, setMediaUri] = useState<Record<string, string>>({});
  const [reportFor, setReportFor] = useState<string | null>(null);
  const [queue, setQueue] = useState<Array<{ id: string; targetType: string; reason: string }>>([]);
  const [listingOpen, setListingOpen] = useState(false);
  const [listingTitle, setListingTitle] = useState('');
  const [listingBody, setListingBody] = useState('');
  const [listingCondition, setListingCondition] = useState<ListingCondition | null>(null);
  const [listingDefect, setListingDefect] = useState('');
  const [listingSafety, setListingSafety] = useState(false);
  const [listings, setListings] = useState<
    Array<{ id: string; title: string; text: string; condition: ListingCondition; defectNote: string; author: { id: string; username: string } }>
  >([]);
  const [activeListingId, setActiveListingId] = useState<string | null>(null);
  const [messageDraft, setMessageDraft] = useState('');
  const [messageSafety, setMessageSafety] = useState(false);
  const [reportScreen, setReportScreen] = useState<{
    targetType: 'post' | 'comment' | 'listing' | 'profile';
    targetId: string;
    authorId: string;
  } | null>(null);
  const [reportTargetType, setReportTargetType] = useState<'post' | 'comment' | 'listing' | 'profile'>('post');
  const [blockScreen, setBlockScreen] = useState<{ userId: string; username: string } | null>(null);
  const [blockConfirmed, setBlockConfirmed] = useState(false);

  const load = useCallback(
    async (nextCursor?: string | null) => {
      try {
        setLoadState(nextCursor ? 'ready' : 'loading');
        const params = new URLSearchParams({ chip });
        if (nextCursor) params.set('cursor', nextCursor);
        const [feedRes, storyRes, listingRes] = await Promise.all([
          apiFetch(`/feed?${params.toString()}`),
          apiFetch('/feed/stories'),
          apiFetch('/feed/listings'),
        ]);
        if (!feedRes.ok) {
          setLoadState('error');
          return;
        }
        const feedParsed = feedListResponseSchema.safeParse(await feedRes.json());
        if (!feedParsed.success) {
          setLoadState('error');
          return;
        }
        setPosts((current) => (nextCursor ? [...current, ...feedParsed.data.items] : feedParsed.data.items));
        setCursor(feedParsed.data.nextCursor);
        if (storyRes.ok) {
          const storyParsed = feedStoriesResponseSchema.safeParse(await storyRes.json());
          if (storyParsed.success) {
            setStories(storyParsed.data.stories);
          }
        }
        if (listingRes.ok) {
          const listingBodyJson = (await listingRes.json()) as {
            listings?: Array<{
              id: string;
              title: string;
              text: string;
              condition: ListingCondition;
              defectNote: string;
              author: { id: string; username: string };
            }>;
          };
          setListings(listingBodyJson.listings ?? []);
        }
        setLoadState('ready');
      } catch {
        setLoadState('error');
      }
    },
    [chip],
  );

  useEffect(() => {
    if (status !== 'ready' && status !== 'offline') {
      return;
    }
    void Promise.resolve().then(() => load());
  }, [load, status]);

  useEffect(() => {
    if (profile?.role !== 'admin') {
      return;
    }
    void apiFetch('/feed/moderation')
      .then(async (response) => {
        if (!response.ok) return;
        const payload = (await response.json()) as { items?: Array<{ id: string; targetType: string; reason: string }> };
        setQueue(payload.items ?? []);
      })
      .catch(() => undefined);
  }, [profile?.role]);

  const header = useMemo(
    () => (
      <View style={{ gap: spacing.md, paddingBottom: spacing.md }}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: spacing.lg, gap: spacing.sm }}
        >
          {feedChips.map((item) => {
            const selected = chip === item;
            return (
              <Pressable
                key={item}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={t(chipKey[item])}
                onPress={() => setFeedChip(item)}
                style={{
                  minHeight: touchTarget,
                  minWidth: touchTarget,
                  paddingHorizontal: spacing.lg,
                  borderRadius: radius.pill,
                  borderWidth: 1,
                  borderColor: selected ? tokens.chipSelectedBg : tokens.border,
                  backgroundColor: selected ? tokens.chipSelectedBg : tokens.chipBg,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <AppText
                  tokens={tokens}
                  weight="semibold"
                  style={{ color: selected ? tokens.chipSelectedText : tokens.chipText }}
                >
                  {t(chipKey[item])}
                </AppText>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={{ paddingHorizontal: spacing.lg, gap: spacing.sm }}>
          <AppText tokens={tokens} weight="semibold">
            {t('feedStories')}
          </AppText>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
            <AppButton tokens={tokens} variant="secondary" label={t('feedStoryAdd')} onPress={() => void addStory()} />
            {stories.map((story) => (
              <View
                key={story.id}
                style={{
                  minWidth: 88,
                  minHeight: touchTarget,
                  padding: spacing.sm,
                  borderRadius: radius.md,
                  borderWidth: 1,
                  borderColor: tokens.border,
                  backgroundColor: tokens.surface,
                }}
              >
                <AppText tokens={tokens} size="sm" weight="semibold">
                  @{story.author.username}
                </AppText>
                <AppText tokens={tokens} size="sm" tone="muted">
                  {story.text}
                </AppText>
              </View>
            ))}
          </ScrollView>
        </View>

        <View style={{ marginHorizontal: spacing.lg, gap: spacing.sm }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            <AppButton tokens={tokens} label={t('feedShareCamera')} onPress={() => void shareMedia(true)} />
            <AppButton tokens={tokens} variant="secondary" label={t('feedShareGallery')} onPress={() => void shareMedia(false)} />
            <AppButton tokens={tokens} variant="ghost" label={t('feedCompose')} onPress={() => setComposeOpen((open) => !open)} />
          </View>
          <AppText tokens={tokens} size="sm" tone="muted">
            {t('feedImagesOnly')}
          </AppText>
          {composeOpen ? (
            <View
              style={{
                gap: spacing.sm,
                padding: spacing.md,
                borderRadius: radius.md,
                borderWidth: 1,
                borderColor: tokens.border,
                backgroundColor: tokens.surface,
              }}
            >
              <TextInput
                accessibilityLabel={t('feedTitle')}
                placeholder={t('feedTitle')}
                placeholderTextColor={tokens.muted}
                value={title}
                onChangeText={setTitle}
                style={{
                  minHeight: touchTarget,
                  borderWidth: 1,
                  borderColor: tokens.border,
                  borderRadius: radius.md,
                  paddingHorizontal: spacing.md,
                  color: tokens.text,
                }}
              />
              <TextInput
                accessibilityLabel={t('feedBody')}
                placeholder={t('feedBody')}
                placeholderTextColor={tokens.muted}
                value={body}
                onChangeText={setBody}
                multiline
                style={{
                  minHeight: touchTarget * 2,
                  borderWidth: 1,
                  borderColor: tokens.border,
                  borderRadius: radius.md,
                  paddingHorizontal: spacing.md,
                  color: tokens.text,
                }}
              />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                {(['article', 'case', 'animation', 'text'] as const).map((item) => (
                  <AppButton
                    key={item}
                    tokens={tokens}
                    variant={kind === item ? 'primary' : 'secondary'}
                    label={t(kindKey[item])}
                    onPress={() => setKind(item)}
                  />
                ))}
              </View>
              {kind === 'case' ? (
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: consent }}
                  accessibilityLabel={t('feedConsent')}
                  onPress={() => setConsent((value) => !value)}
                  style={{ minHeight: touchTarget, justifyContent: 'center' }}
                >
                  <AppText tokens={tokens} size="sm">
                    {consent ? '☑' : '☐'} {t('feedConsent')}
                  </AppText>
                </Pressable>
              ) : null}
              <AppButton tokens={tokens} label={t('feedPublish')} onPress={() => void publish()} />
            </View>
          ) : null}
        </View>

        <View
          style={{
            marginHorizontal: spacing.lg,
            padding: spacing.md,
            borderRadius: radius.md,
            backgroundColor: tokens.warningBg,
          }}
        >
          <AppText tokens={tokens} size="sm" weight="semibold" style={{ color: tokens.warningText }}>
            {t('educationWarning')}
          </AppText>
        </View>

        <View style={{ marginHorizontal: spacing.lg, gap: spacing.sm }}>
          <AppText tokens={tokens} weight="semibold">
            {t('staffQuickAccess')}
          </AppText>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {(
              [
                ['guides', 'staffGuides'],
                ['handover', 'staffHandover'],
                ['colleagues', 'staffColleagues'],
                ['agenda', 'staffAgenda'],
                ['culture', 'staffCulture'],
              ] as const
            ).map(([tool, key]) => (
              <Pressable
                key={tool}
                accessibilityRole="button"
                accessibilityLabel={t(key)}
                onPress={() => openStaffTool(tool)}
                style={{
                  minHeight: touchTarget,
                  minWidth: touchTarget,
                  paddingHorizontal: spacing.md,
                  borderRadius: radius.md,
                  justifyContent: 'center',
                  backgroundColor: tokens.surface,
                }}
              >
                <AppText tokens={tokens}>{t(key)}</AppText>
              </Pressable>
            ))}
          </View>
        </View>

        {profile?.role === 'admin' ? (
          <View style={{ marginHorizontal: spacing.lg, gap: spacing.sm }}>
            <AppText tokens={tokens} weight="semibold">
              {t('feedModeration')}
            </AppText>
            {queue.length === 0 ? (
              <AppText tokens={tokens} tone="muted">
                {t('feedModerationEmpty')}
              </AppText>
            ) : (
              queue.map((item) => (
                <View key={item.id} style={{ gap: spacing.sm }}>
                  <AppText tokens={tokens} size="sm">
                    {item.targetType} · {item.reason}
                  </AppText>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                    <AppButton tokens={tokens} label={t('feedApprove')} onPress={() => void decide(item.id, 'approve')} />
                    <AppButton tokens={tokens} variant="secondary" label={t('feedRemove')} onPress={() => void decide(item.id, 'remove')} />
                    <AppButton tokens={tokens} variant="ghost" label={t('feedWarn')} onPress={() => void decide(item.id, 'warn')} />
                    <AppButton tokens={tokens} variant="ghost" label={t('feedRestrict')} onPress={() => void decide(item.id, 'restrict')} />
                  </View>
                </View>
              ))
            )}
          </View>
        ) : null}

        <View style={{ marginHorizontal: spacing.lg, gap: spacing.sm }}>
          <AppButton
            tokens={tokens}
            variant="secondary"
            label={t('feedListingOpen')}
            onPress={() => setListingOpen((open) => !open)}
          />
          {listingOpen ? (
            <ListingComposer
              tokens={tokens}
              title={listingTitle}
              body={listingBody}
              condition={listingCondition}
              defect={listingDefect}
              safetyAck={listingSafety}
              onTitle={setListingTitle}
              onBody={setListingBody}
              onCondition={setListingCondition}
              onDefect={setListingDefect}
              onSafety={() => setListingSafety((value) => !value)}
              onPublish={() => void publishListing()}
            />
          ) : null}
          {listings.length === 0 ? (
            <AppText tokens={tokens} tone="muted" size="sm">
              {t('feedListingEmpty')}
            </AppText>
          ) : (
            listings.map((item) => (
              <View
                key={item.id}
                style={{
                  gap: spacing.xs,
                  padding: spacing.md,
                  borderRadius: radius.md,
                  borderWidth: 1,
                  borderColor: tokens.border,
                  backgroundColor: tokens.surface,
                }}
              >
                <AppText tokens={tokens} weight="semibold">
                  {item.title}
                </AppText>
                <AppText tokens={tokens} size="sm">
                  {t(
                    item.condition === 'unused'
                      ? 'feedConditionUnused'
                      : item.condition === 'like_new'
                        ? 'feedConditionLikeNew'
                        : item.condition === 'lightly_used'
                          ? 'feedConditionLight'
                          : 'feedConditionWorn',
                  )}
                </AppText>
                <AppText tokens={tokens} size="sm" tone="muted">
                  {item.text}
                </AppText>
                {item.defectNote ? (
                  <AppText tokens={tokens} size="sm">
                    {item.defectNote}
                  </AppText>
                ) : null}
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                  <AppButton
                    tokens={tokens}
                    variant="ghost"
                    label={t('feedReport')}
                    onPress={() => {
                      setReportTargetType('listing');
                      setReportScreen({ targetType: 'listing', targetId: item.id, authorId: item.author.id });
                    }}
                  />
                  <AppButton
                    tokens={tokens}
                    variant="ghost"
                    label={t('feedListingMessage')}
                    onPress={() => setActiveListingId(item.id)}
                  />
                  <AppButton
                    tokens={tokens}
                    variant="ghost"
                    label={t('feedBlock')}
                    onPress={() => {
                      setBlockConfirmed(false);
                      setBlockScreen({ userId: item.author.id, username: item.author.username });
                    }}
                  />
                </View>
              </View>
            ))
          )}
          {activeListingId ? (
            <ListingMessageComposer
              tokens={tokens}
              draft={messageDraft}
              safetyAck={messageSafety}
              onDraft={setMessageDraft}
              onSafety={() => setMessageSafety((value) => !value)}
              onSend={() => void sendListingMessage()}
            />
          ) : null}
          {reportScreen ? (
            <ReportScreen
              tokens={tokens}
              targetType={reportTargetType}
              onTargetType={setReportTargetType}
              onCategory={(category) => void submitReport(category)}
            />
          ) : null}
          {blockScreen ? (
            <BlockScreen
              tokens={tokens}
              username={blockScreen.username}
              confirmed={blockConfirmed}
              onConfirm={() => setBlockConfirmed((value) => !value)}
              onBlock={() => void confirmBlock()}
              onMute={() => void confirmMute()}
            />
          ) : null}
        </View>

        {message ? (
          <AppText tokens={tokens} style={{ marginHorizontal: spacing.lg }}>
            {message}
          </AppText>
        ) : null}
      </View>
    ),
    [
      activeListingId,
      blockConfirmed,
      blockScreen,
      body,
      chip,
      composeOpen,
      consent,
      kind,
      listingBody,
      listingCondition,
      listingDefect,
      listingOpen,
      listingSafety,
      listingTitle,
      listings,
      message,
      messageDraft,
      messageSafety,
      profile?.role,
      queue,
      reportScreen,
      reportTargetType,
      setFeedChip,
      stories,
      t,
      title,
      tokens,
    ],
  );

  if (status !== 'ready' && status !== 'offline') {
    return <ScreenState tokens={tokens} status={status} onRetry={() => setScreenStatus('ready')} />;
  }

  async function shareMedia(capture: boolean) {
    setMessage(null);
    if (!authenticated) {
      setMessage(t('feedNeedAuth'));
      return;
    }
    try {
      const next = await pickAndPrepare(capture);
      if (next === 'denied') {
        setMessage(t('permissionDenied'));
        return;
      }
      if (next === 'failed') {
        setMessage(t('photoAddFailed'));
        return;
      }
      if (!next) return;
      const uploaded = await apiFetch('/uploads', {
        method: 'POST',
        body: JSON.stringify({
          schema_version: 1,
          filename: next.filename,
          mime: next.mime,
          contentBase64: next.contentBase64,
        }),
      });
      if (!uploaded.ok) {
        setMessage(t('feedPublishFailed'));
        return;
      }
      const payload = (await uploaded.json()) as { uploadId?: string };
      if (payload.uploadId) {
        setUploadId(payload.uploadId);
        setComposeOpen(true);
      }
    } catch {
      setMessage(t('feedPublishFailed'));
    }
  }

  async function publish() {
    setMessage(null);
    if (!authenticated) {
      setMessage(t('feedNeedAuth'));
      return;
    }
    const response = await apiFetch('/feed/posts', {
      method: 'POST',
      body: JSON.stringify({
        schema_version: 1,
        kind,
        title: title.trim() || t('feedTitle'),
        text: body.trim() || t('feedBody'),
        license: 'cc-by',
        sourceUrl: 'https://example.edu/paylasim',
        ...(uploadId ? { uploadId } : {}),
        ...(kind === 'case' ? { consent } : {}),
      }),
    });
    if (!response.ok) {
      setMessage(t('feedPublishFailed'));
      return;
    }
    setTitle('');
    setBody('');
    setUploadId(null);
    setConsent(false);
    setComposeOpen(false);
    await load();
  }

  async function addStory() {
    setMessage(null);
    if (!authenticated) {
      setMessage(t('feedNeedAuth'));
      return;
    }
    const response = await apiFetch('/feed/stories', {
      method: 'POST',
      body: JSON.stringify({ schema_version: 1, text: t('feedStoryAdd') }),
    });
    if (!response.ok) {
      setMessage(t('feedPublishFailed'));
      return;
    }
    await load();
  }

  async function publishListing() {
    setMessage(null);
    if (!authenticated) {
      setMessage(t('feedNeedAuth'));
      return;
    }
    if (!listingCondition) {
      setMessage(t('feedListingNeedCondition'));
      return;
    }
    if (!listingSafety) {
      setMessage(t('feedListingNeedSafety'));
      return;
    }
    const response = await apiFetch('/feed/listings', {
      method: 'POST',
      body: JSON.stringify({
        schema_version: 1,
        title: listingTitle.trim() || t('feedListingTitle'),
        text: listingBody.trim() || t('feedListingBody'),
        condition: listingCondition,
        defectNote: listingDefect.trim() || undefined,
        safetyAcknowledged: true,
      }),
    });
    if (!response.ok) {
      setMessage(t('feedPublishFailed'));
      return;
    }
    const payload = (await response.json()) as { id?: string };
    setListingTitle('');
    setListingBody('');
    setListingCondition(null);
    setListingDefect('');
    setListingSafety(false);
    setListingOpen(false);
    if (payload.id) setActiveListingId(payload.id);
    await load();
  }

  async function sendListingMessage() {
    setMessage(null);
    if (!authenticated) {
      setMessage(t('feedNeedAuth'));
      return;
    }
    const listing = listings.find((item) => item.id === activeListingId);
    if (!listing || !messageSafety) {
      setMessage(t('feedListingNeedSafety'));
      return;
    }
    const response = await apiFetch('/feed/messages', {
      method: 'POST',
      body: JSON.stringify({
        schema_version: 1,
        toUserId: listing.author.id,
        text: messageDraft.trim(),
        listingId: listing.id,
        safetyAcknowledged: true,
      }),
    });
    if (!response.ok) {
      setMessage(t('feedPublishFailed'));
      return;
    }
    setMessageDraft('');
    setMessageSafety(false);
  }

  async function submitReport(category: string) {
    if (!reportScreen) return;
    let targetId = reportScreen.targetId;
    if (reportTargetType === 'profile') targetId = reportScreen.authorId;
    if (reportTargetType === 'listing' && reportScreen.targetType !== 'listing') {
      targetId = listings[0]?.id ?? '';
    }
    if (reportTargetType === 'comment') {
      targetId =
        reportScreen.targetType === 'comment'
          ? reportScreen.targetId
          : (Object.values(openComments).flat()[0]?.id ?? '');
    }
    if (reportTargetType === 'post' && reportScreen.targetType !== 'post') {
      targetId = posts[0]?.id ?? '';
    }
    if (!targetId) {
      setMessage(t('feedPublishFailed'));
      return;
    }
    const ok = await act('/feed/reports', {
      schema_version: 1,
      targetType: reportTargetType,
      targetId,
      category,
    });
    setMessage(ok ? t('feedReported') : t('feedReportDup'));
    setReportScreen(null);
    if (ok) await load();
  }

  async function confirmBlock() {
    if (!blockScreen || !blockConfirmed) return;
    const ok = await act('/feed/blocks', { schema_version: 1, userId: blockScreen.userId });
    if (ok) {
      setMessage(t('feedBlocked'));
      setBlockScreen(null);
      setBlockConfirmed(false);
      await load();
    }
  }

  async function confirmMute() {
    if (!blockScreen || !blockConfirmed) return;
    const ok = await act('/feed/mutes', { schema_version: 1, userId: blockScreen.userId });
    if (ok) {
      setMessage(t('feedMuted'));
      setBlockScreen(null);
      setBlockConfirmed(false);
      await load();
    }
  }

  async function decide(id: string, decision: 'approve' | 'remove' | 'warn' | 'restrict') {
    await apiFetch(`/feed/moderation/${id}/decide`, {
      method: 'POST',
      body: JSON.stringify({ schema_version: 1, decision }),
    });
    setQueue((items) => items.filter((item) => item.id !== id));
    await load();
  }

  async function act(path: string, payload?: Record<string, unknown>) {
    if (!authenticated) {
      setMessage(t('feedNeedAuth'));
      return false;
    }
    try {
      const response = await apiFetch(path, {
        method: 'POST',
        ...(payload ? { body: JSON.stringify(payload) } : {}),
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  async function reveal(post: FeedPostView) {
    setRevealed((current) => ({ ...current, [post.id]: true }));
    if (!post.hasMedia) return;
    const response = await apiFetch(`/feed/posts/${post.id}/media`);
    if (!response.ok) return;
    const payload = (await response.json()) as { mime?: string; contentBase64?: string };
    if (payload.mime && payload.contentBase64) {
      setMediaUri((current) => ({
        ...current,
        [post.id]: `data:${payload.mime};base64,${payload.contentBase64}`,
      }));
    }
  }

  if (loadState === 'loading' && posts.length === 0) {
    return (
      <View style={{ flex: 1 }}>
        {header}
        <ScreenState tokens={tokens} status="loading" />
      </View>
    );
  }

  if (loadState === 'error' && posts.length === 0) {
    return (
      <View style={{ flex: 1 }}>
        {header}
        <ScreenState
          tokens={tokens}
          status={connection === 'offline' ? 'offline' : 'error'}
          onRetry={() => void load()}
        />
      </View>
    );
  }

  return (
    <FlatList
      data={posts}
      keyExtractor={(item) => item.id}
      ListHeaderComponent={header}
      contentContainerStyle={{ paddingBottom: spacing.xl, gap: spacing.md }}
      ListEmptyComponent={
        <View style={{ padding: spacing.lg }}>
          <AppText tokens={tokens} weight="semibold">
            {t('emptyTitle')}
          </AppText>
          <AppText tokens={tokens} tone="muted">
            {t('feedEmpty')}
          </AppText>
        </View>
      }
      ListFooterComponent={
        cursor ? (
          <View style={{ paddingHorizontal: spacing.lg }}>
            <AppButton tokens={tokens} variant="secondary" label={t('feedLoadMore')} onPress={() => void load(cursor)} />
          </View>
        ) : undefined
      }
      renderItem={({ item }) => (
        <FeedCard
          tokens={tokens}
          post={item}
          revealed={Boolean(revealed[item.id])}
          mediaUri={mediaUri[item.id]}
          comments={openComments[item.id]}
          draft={commentDrafts[item.id] ?? ''}
          reportOpen={reportFor === item.id}
          onFollow={() =>
            void act('/feed/follow', { schema_version: 1, userId: item.author.id }).then((ok) => {
              if (ok) void load();
            })
          }
          onLike={() =>
            void act(`/feed/posts/${item.id}/like`).then((ok) => {
              if (ok) void load();
            })
          }
          onSave={() =>
            void act(`/feed/posts/${item.id}/save`).then((ok) => {
              if (ok) void load();
            })
          }
          onShare={() => void act(`/feed/posts/${item.id}/share`)}
          onReveal={() => void reveal(item)}
          onToggleComments={() => {
            void apiFetch(`/feed/posts/${item.id}/comments`).then(async (response) => {
              if (!response.ok) return;
              const payload = (await response.json()) as {
                comments?: Array<{ id: string; text: string; author?: { id: string } }>;
              };
              setOpenComments((current) => ({ ...current, [item.id]: payload.comments ?? [] }));
            });
          }}
          onDraft={(value) => setCommentDrafts((current) => ({ ...current, [item.id]: value }))}
          onSendComment={() =>
            void act(`/feed/posts/${item.id}/comments`, {
              schema_version: 1,
              text: commentDrafts[item.id] ?? '',
            }).then(async (ok) => {
              if (!ok) {
                await keepDraft('comment', commentDrafts[item.id] ?? '');
                setMessage(t('draftKept'));
                return;
              }
              setCommentDrafts((current) => ({ ...current, [item.id]: '' }));
              void load();
            })
          }
          onReport={() => {
            setReportFor((current) => (current === item.id ? null : item.id));
            setReportTargetType('post');
            setReportScreen({ targetType: 'post', targetId: item.id, authorId: item.author.id });
          }}
          onReportComment={(commentId) => {
            const comment = openComments[item.id]?.find((row) => row.id === commentId);
            setReportTargetType('comment');
            setReportScreen({
              targetType: 'comment',
              targetId: commentId,
              authorId: comment?.author?.id ?? item.author.id,
            });
          }}
          onReportCategory={(category) =>
            void act('/feed/reports', {
              schema_version: 1,
              targetType: 'post',
              targetId: item.id,
              category,
            }).then(async (ok) => {
              setMessage(ok ? t('feedReported') : t('feedReportDup'));
              setReportFor(null);
              if (ok) await load();
            })
          }
          onBlock={() => {
            setBlockConfirmed(false);
            setBlockScreen({ userId: item.author.id, username: item.author.username });
          }}
          onMute={() => {
            setBlockConfirmed(false);
            setBlockScreen({ userId: item.author.id, username: item.author.username });
          }}
        />
      )}
    />
  );
}

function FeedCard({
  tokens,
  post,
  revealed,
  mediaUri,
  comments,
  draft,
  reportOpen,
  onFollow,
  onLike,
  onSave,
  onShare,
  onReveal,
  onToggleComments,
  onDraft,
  onSendComment,
  onReport,
  onReportComment,
  onReportCategory,
  onBlock,
  onMute,
}: {
  tokens: ThemeTokens;
  post: FeedPostView;
  revealed: boolean;
  mediaUri?: string;
  comments?: Array<{ id: string; text: string; author?: { id: string } }>;
  draft: string;
  reportOpen: boolean;
  onFollow: () => void;
  onLike: () => void;
  onSave: () => void;
  onShare: () => void;
  onReveal: () => void;
  onToggleComments: () => void;
  onDraft: (value: string) => void;
  onSendComment: () => void;
  onReport: () => void;
  onReportComment: (commentId: string) => void;
  onReportCategory: (category: string) => void;
  onBlock: () => void;
  onMute: () => void;
}) {
  const { t, locale } = useCopy();
  const initials = post.author.displayName
    .split(' ')
    .map((part) => part[0] ?? '')
    .join('')
    .slice(0, 2)
    .toUpperCase();
  const branchRecord = findBranch(seedBranchCatalog, post.author.branch);
  const branchName = branchRecord ? branchLabel(locale, branchRecord) : post.author.branch;
  const branchLine = post.author.classYear
    ? `${branchName} · ${post.author.classYear}. ${t('feedClassYear')}`
    : branchName;
  const showSensitive = post.sensitive && !revealed;

  return (
    <View
      style={{
        marginHorizontal: spacing.lg,
        backgroundColor: tokens.surface,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: tokens.border,
        overflow: 'hidden',
      }}
    >
      <View
        style={{
          padding: spacing.md,
          flexDirection: 'row',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: spacing.sm,
        }}
      >
        <View
          style={{
            width: 44,
            height: 44,
            borderRadius: 22,
            backgroundColor: tokens.badgeBg,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <AppText tokens={tokens} size="sm" weight="semibold" style={{ color: tokens.badgeText }}>
            {initials}
          </AppText>
        </View>
        <View style={{ flex: 1, minWidth: 140 }}>
          <AppText tokens={tokens} weight="semibold">
            @{post.author.username}
            {post.author.academicApproved ? ` · ${t('academicApproved')}` : ''}
          </AppText>
          <AppText tokens={tokens} tone="muted" size="sm">
            {branchLine}
          </AppText>
        </View>
        <AppButton
          tokens={tokens}
          variant="ghost"
          label={post.following ? t('feedFollowing') : t('follow')}
          onPress={onFollow}
        />
      </View>
      <View
        style={{
          minHeight: 160,
          backgroundColor: post.sensitive ? tokens.sensitiveBg : tokens.cardMedia,
          alignItems: 'center',
          justifyContent: 'center',
          padding: spacing.lg,
          gap: spacing.sm,
        }}
      >
        <AppText tokens={tokens} size="sm" style={{ color: tokens.sensitiveText }}>
          {t(kindKey[post.kind])}
        </AppText>
        {showSensitive ? (
          <>
            <AppText tokens={tokens} weight="semibold" style={{ color: tokens.sensitiveText }}>
              {t('sampleCaseTitle')}
            </AppText>
            <AppText tokens={tokens} size="sm" style={{ color: tokens.sensitiveText }}>
              {t('feedSensitiveHint')}
            </AppText>
            <AppButton tokens={tokens} variant="secondary" label={t('viewSensitive')} onPress={onReveal} />
          </>
        ) : mediaUri ? (
          <Image
            accessibilityLabel={post.title}
            source={{ uri: mediaUri }}
            style={{ width: '100%', height: 160, borderRadius: radius.md }}
          />
        ) : (
          <AppText tokens={tokens} weight="semibold" style={{ color: tokens.sensitiveText }}>
            {post.title}
          </AppText>
        )}
      </View>
      <View style={{ padding: spacing.md, gap: spacing.sm }}>
        <AppText tokens={tokens} weight="bold">
          {post.title}
        </AppText>
        <AppText tokens={tokens} tone="muted" size="sm">
          {post.text}
        </AppText>
        <View
          style={{
            padding: spacing.sm,
            borderRadius: radius.sm,
            backgroundColor: tokens.surfaceMuted,
          }}
        >
          <AppText tokens={tokens} size="sm">
            {t('feedEducationCard')}
          </AppText>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md }}>
          <Action tokens={tokens} label={`${t('likes')} ${post.likeCount}`} onPress={onLike} />
          <Action tokens={tokens} label={`${t('comments')} ${post.commentCount}`} onPress={onToggleComments} />
          <Action tokens={tokens} label={post.saved ? t('feedSaved') : t('save')} onPress={onSave} />
          <Action tokens={tokens} label={t('share')} onPress={onShare} />
          <Action tokens={tokens} label={t('feedReport')} onPress={onReport} />
          <Action tokens={tokens} label={t('feedBlock')} onPress={onBlock} />
          <Action tokens={tokens} label={t('feedMute')} onPress={onMute} />
        </View>
        {reportOpen
          ? reportKeys.map((item) => (
              <AppButton
                key={item.category}
                tokens={tokens}
                variant="secondary"
                label={t(item.key)}
                onPress={() => onReportCategory(item.category)}
              />
            ))
          : null}
        {comments ? (
          <View style={{ gap: spacing.sm }}>
            {comments.map((comment) => (
              <View key={comment.id} style={{ gap: spacing.xs }}>
                <AppText tokens={tokens} size="sm">
                  {comment.text}
                </AppText>
                <AppButton
                  tokens={tokens}
                  variant="ghost"
                  label={t('feedReport')}
                  onPress={() => onReportComment(comment.id)}
                />
              </View>
            ))}
            <TextInput
              accessibilityLabel={t('feedCommentHint')}
              placeholder={t('feedCommentHint')}
              placeholderTextColor={tokens.muted}
              value={draft}
              onChangeText={onDraft}
              style={{
                minHeight: touchTarget,
                borderWidth: 1,
                borderColor: tokens.border,
                borderRadius: radius.md,
                paddingHorizontal: spacing.md,
                color: tokens.text,
              }}
            />
            <AppButton tokens={tokens} label={t('feedCommentSend')} onPress={onSendComment} />
          </View>
        ) : null}
      </View>
    </View>
  );
}

function Action({ tokens, label, onPress }: { tokens: ThemeTokens; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={{ minWidth: touchTarget, minHeight: touchTarget, justifyContent: 'center' }}
    >
      <AppText tokens={tokens} size="sm">
        {label}
      </AppText>
    </Pressable>
  );
}
