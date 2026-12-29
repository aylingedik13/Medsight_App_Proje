import {
  formatLocaleCurrency,
  formatLocaleNumber,
  listingConditions,
  marketCategories,
  radius,
  safetyChecklistIds,
  spacing,
  touchTarget,
  type ListingCondition,
  type MarketCategory,
  type ThemeTokens,
} from '@medsight/shared';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, Linking, Platform, Pressable, TextInput, View } from 'react-native';

import { apiFetch } from '@/auth/session';
import { AppButton } from '@/components/ui/app-button';
import { AppText } from '@/components/ui/app-text';
import { ScreenState } from '@/components/ui/screen-state';
import { useCopy } from '@/i18n/use-copy';
import { useAppStore } from '@/state/app-store';
import { useDetailBack } from '@/state/use-detail-back';
import { keepDraft, latestDraft } from '@/vault/drafts';
import { openAppSettings, pickListingCamera, pickListingGallery } from '@/upload/listing-photo';
import type { PreparedUpload } from '@/upload/prepare-image';

type ListingItem = {
  id: string;
  category: MarketCategory;
  title: string;
  text: string;
  condition: ListingCondition;
  defectNote: string;
  free: boolean;
  priceTry: number;
  photos?: Array<{ id: string }>;
  author: { id: string; displayName: string };
};

type DiscountItem = {
  id: string;
  title: string;
  priceTry: number;
  discountPercent: number;
  url: string;
};

type SummaryView = {
  empty: boolean;
  solvedCount: number;
  averageStars: number | null;
  averageAccuracy: number | null;
  topTopics: string[];
  repeatedNotes: string[];
  repeatedCards: string[];
};

const conditionKey: Record<ListingCondition, 'feedConditionUnused' | 'feedConditionLikeNew' | 'feedConditionLight' | 'feedConditionWorn'> = {
  unused: 'feedConditionUnused',
  like_new: 'feedConditionLikeNew',
  lightly_used: 'feedConditionLight',
  worn: 'feedConditionWorn',
};

const categoryKey: Record<MarketCategory, 'marketCategoryBook' | 'marketCategoryEquipment'> = {
  book: 'marketCategoryBook',
  equipment: 'marketCategoryEquipment',
};

export function MarketScreen({ tokens }: { tokens: ThemeTokens }) {
  const { t, locale } = useCopy();
  const connection = useAppStore((state) => state.connection);
  const authenticated = useAppStore((state) => state.authenticated);
  const [status, setStatus] = useState<'loading' | 'ready' | 'empty' | 'error' | 'offline'>('loading');
  const [listings, setListings] = useState<ListingItem[]>([]);
  const [discounts, setDiscounts] = useState<DiscountItem[]>([]);
  const [summary, setSummary] = useState<SummaryView | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [composeOpen, setComposeOpen] = useState(false);
  const [category, setCategory] = useState<MarketCategory>('book');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [condition, setCondition] = useState<ListingCondition | null>(null);
  const [defect, setDefect] = useState('');
  const [safety, setSafety] = useState(false);
  const [active, setActive] = useState<ListingItem | null>(null);
  const [draft, setDraft] = useState('');
  const [messageSafety, setMessageSafety] = useState(false);
  const [pendingUrl, setPendingUrl] = useState<DiscountItem | null>(null);
  const [photos, setPhotos] = useState<PreparedUpload[]>([]);
  const [photoPrompt, setPhotoPrompt] = useState<'gallery' | 'camera' | null>(null);
  const [photoDenied, setPhotoDenied] = useState(false);
  const [photoLimited, setPhotoLimited] = useState(false);
  const [photosEnabled, setPhotosEnabled] = useState(false);
  const [price, setPrice] = useState('');
  const [free, setFree] = useState(false);
  const [detail, setDetail] = useState<ListingItem | null>(null);

  const load = useCallback(async () => {
    if (connection === 'offline') {
      setStatus('offline');
      return;
    }
    if (!authenticated) {
      setStatus('error');
      setMessage(t('marketNeedLogin'));
      return;
    }
    setStatus('loading');
    try {
      const [listingRes, discountRes, summaryRes] = await Promise.all([
        apiFetch('/market/listings'),
        apiFetch('/market/discounts'),
        apiFetch('/cases/summary'),
      ]);
      if (!listingRes.ok) {
        setStatus('error');
        return;
      }
      const listingBody = (await listingRes.json()) as { listings?: ListingItem[]; photosEnabled?: boolean };
      const next = listingBody.listings ?? [];
      setListings(next);
      setPhotosEnabled(listingBody.photosEnabled === true);
      if (discountRes.ok) {
        const discountBody = (await discountRes.json()) as { items?: DiscountItem[] };
        setDiscounts(discountBody.items ?? []);
      }
      if (summaryRes.ok) {
        setSummary((await summaryRes.json()) as SummaryView);
      }
      setStatus(next.length === 0 ? 'empty' : 'ready');
    } catch {
      setStatus('error');
    }
  }, [authenticated, connection, t]);

  useEffect(() => {
    void Promise.resolve().then(() => load());
  }, [load]);

  useEffect(() => {
    void latestDraft('listing').then((text) => {
      if (text) setBody(text);
    });
    void latestDraft('message').then((text) => {
      if (text) setDraft(text);
    });
  }, []);

  async function publish() {
    if (!condition) {
      setMessage(t('marketConditionRequired'));
      return;
    }
    if (!safety) {
      setMessage(t('marketSafetyRequired'));
      return;
    }
    const parsedPrice = Number(price);
    if (!free && (!price.trim() || !Number.isInteger(parsedPrice) || parsedPrice < 1 || parsedPrice > 100_000)) {
      setMessage(t('marketPriceInvalid'));
      return;
    }
    const photoIds: string[] = [];
    if (photosEnabled) {
      for (const item of photos) {
        const uploaded = await apiFetch('/market/photos', {
          method: 'POST',
          body: JSON.stringify({
            schema_version: 1,
            filename: item.filename,
            mime: item.mime,
            contentBase64: item.contentBase64,
          }),
        });
        if (!uploaded.ok) {
          setMessage(t('marketPublishFailed'));
          return;
        }
        const bodyJson = (await uploaded.json()) as { uploadId?: string };
        if (!bodyJson.uploadId) {
          setMessage(t('marketPublishFailed'));
          return;
        }
        photoIds.push(bodyJson.uploadId);
      }
    }
    try {
      const response = await apiFetch('/market/listings', {
        method: 'POST',
        body: JSON.stringify({
          schema_version: 1,
          category,
          title: title.trim() || t('marketTitleHint'),
          text: body.trim() || t('marketBodyHint'),
          condition,
          defectNote: defect.trim() || undefined,
          safetyAcknowledged: true,
          free,
          priceTry: free ? 0 : parsedPrice,
          photoIds: photoIds.length > 0 ? photoIds : undefined,
        }),
      });
      if (!response.ok) {
        await keepDraft('listing', body);
        setMessage(t('draftKept'));
        return;
      }
    } catch {
      await keepDraft('listing', body);
      setMessage(t('draftKept'));
      return;
    }
    setComposeOpen(false);
    setTitle('');
    setBody('');
    setCondition(null);
    setDefect('');
    setSafety(false);
    setPhotos([]);
    setPhotoPrompt(null);
    setPhotoDenied(false);
    setPhotoLimited(false);
    setPrice('');
    setFree(false);
    await load();
  }

  async function startPhoto(source: 'gallery' | 'camera') {
    setMessage(null);
    setPhotoDenied(false);
    if (Platform.OS === 'web') {
      await finishPhoto(source);
      return;
    }
    setPhotoPrompt(source);
  }

  async function finishPhoto(source: 'gallery' | 'camera') {
    setPhotoPrompt(null);
    try {
      const result = source === 'camera' ? await pickListingCamera() : await pickListingGallery();
      if (result.status === 'denied') {
        setPhotoDenied(true);
        return;
      }
      if (result.status === 'failed') {
        setMessage(t('photoAddFailed'));
        return;
      }
      if (result.status === 'picked') {
        setPhotos((current) => (current.length >= 4 ? current : [...current, result.photo]));
        setPhotoLimited(result.access === 'limited');
        setPhotoDenied(false);
      }
    } catch {
      setPhotoDenied(true);
    }
  }

  function continueWithoutPhoto() {
    setPhotos([]);
    setPhotoDenied(false);
    setPhotoPrompt(null);
    setPhotoLimited(false);
  }

  function priceLabel(item: ListingItem) {
    return item.free ? t('marketPriceFree') : formatLocaleCurrency(item.priceTry, locale);
  }

  async function sendMessage() {
    if (!active || !messageSafety) {
      setMessage(t('marketSafetyRequired'));
      return;
    }
    try {
      const response = await apiFetch('/market/messages', {
        method: 'POST',
        body: JSON.stringify({
          schema_version: 1,
          toUserId: active.author.id,
          listingId: active.id,
          text: draft.trim(),
          safetyAcknowledged: true,
        }),
      });
      if (!response.ok) {
        await keepDraft('message', draft);
        setMessage(t('draftKept'));
        return;
      }
    } catch {
      await keepDraft('message', draft);
      setMessage(t('draftKept'));
      return;
    }
    setDraft('');
    setMessageSafety(false);
    setMessage(t('marketMessageSent'));
  }

  async function confirmOpen() {
    if (!pendingUrl) return;
    const response = await apiFetch('/market/discounts/open', {
      method: 'POST',
      body: JSON.stringify({ schema_version: 1, discountId: pendingUrl.id, url: pendingUrl.url }),
    });
    if (!response.ok) {
      setMessage(t('marketStoreDenied'));
      setPendingUrl(null);
      return;
    }
    const opened = (await response.json()) as { url: string };
    setPendingUrl(null);
    await Linking.openURL(opened.url);
  }

  useDetailBack(detail !== null || active !== null || pendingUrl !== null || photoPrompt !== null || composeOpen, () => {
    if (detail) {
      setDetail(null);
      return;
    }
    if (active) {
      setActive(null);
      return;
    }
    if (pendingUrl) {
      setPendingUrl(null);
      return;
    }
    if (photoPrompt) {
      setPhotoPrompt(null);
      return;
    }
    setComposeOpen(false);
  });

  if (status !== 'ready' && status !== 'empty') {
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
    <FlatList
      data={listings}
      keyExtractor={(item) => item.id}
      style={{ flex: 1, backgroundColor: tokens.bg }}
      contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}
      ListHeaderComponent={
        <View style={{ gap: spacing.md }}>
          <AppText tokens={tokens} size="lg" weight="bold">
            {t('marketTitle')}
          </AppText>
          <View style={{ padding: spacing.md, borderRadius: radius.md, backgroundColor: tokens.warningBg }}>
            <AppText tokens={tokens} size="sm" weight="semibold" style={{ color: tokens.warningText }}>
              {t('educationWarning')}
            </AppText>
          </View>
          <View style={{ padding: spacing.md, borderRadius: radius.md, backgroundColor: tokens.surface, gap: spacing.xs }}>
            <AppText tokens={tokens} weight="semibold">
              {t('marketSummaryTitle')}
            </AppText>
            {!summary || summary.empty ? (
              <AppText tokens={tokens} size="sm" tone="muted">
                {t('caseSummaryEmpty')}
              </AppText>
            ) : (
              <>
                <AppText tokens={tokens} size="sm">
                  {t('caseSolved')}: {summary.solvedCount}
                </AppText>
                <AppText tokens={tokens} size="sm">
                  {t('caseAvgStars')}: {summary.averageStars ?? '-'}
                </AppText>
                <AppText tokens={tokens} size="sm">
                  {t('caseAvgAccuracy')}: {summary.averageAccuracy ?? '-'}
                </AppText>
                <AppText tokens={tokens} size="sm">
                  {t('caseTopTopics')}: {summary.topTopics.join(', ') || '-'}
                </AppText>
                <AppText tokens={tokens} size="sm">
                  {t('caseRepeatedNotes')}: {summary.repeatedNotes.join(', ') || '-'}
                </AppText>
                <AppText tokens={tokens} size="sm">
                  {t('caseRepeatedCards')}: {summary.repeatedCards.join(', ') || '-'}
                </AppText>
              </>
            )}
          </View>
          <AppText tokens={tokens} weight="semibold">
            {t('marketDiscounts')}
          </AppText>
          {discounts.map((item) => (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityLabel={`${item.title} ${t('marketOpenStore')}`}
              onPress={() => setPendingUrl(item)}
              style={{
                minHeight: touchTarget,
                padding: spacing.md,
                borderRadius: radius.md,
                backgroundColor: tokens.surface,
              }}
            >
              <AppText tokens={tokens} weight="semibold">
                {item.title}
              </AppText>
              <AppText tokens={tokens} size="sm">
                {formatLocaleCurrency(item.priceTry, locale)} · %{formatLocaleNumber(item.discountPercent, locale)}
              </AppText>
            </Pressable>
          ))}
          {pendingUrl ? (
            <View style={{ gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, backgroundColor: tokens.surface }}>
              <AppText tokens={tokens}>{t('marketExternalWarning')}</AppText>
              <AppButton tokens={tokens} label={t('marketConfirmOpen')} onPress={() => void confirmOpen()} />
              <AppButton tokens={tokens} variant="secondary" label={t('marketCancelOpen')} onPress={() => setPendingUrl(null)} />
            </View>
          ) : null}
          <AppButton
            tokens={tokens}
            label={composeOpen ? t('marketCloseCompose') : t('marketCreate')}
            onPress={() => setComposeOpen((value) => !value)}
          />
          {composeOpen ? (
            <View style={{ gap: spacing.sm }}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                {marketCategories.map((item) => (
                  <AppButton
                    key={item}
                    tokens={tokens}
                    variant={category === item ? 'primary' : 'secondary'}
                    label={t(categoryKey[item])}
                    onPress={() => setCategory(item)}
                  />
                ))}
              </View>
              <TextInput
                accessibilityLabel={t('marketTitleHint')}
                placeholder={t('marketTitleHint')}
                placeholderTextColor={tokens.muted}
                value={title}
                onChangeText={setTitle}
                style={{
                  minHeight: touchTarget,
                  borderWidth: 1,
                  borderColor: tokens.border,
                  borderRadius: radius.md,
                  color: tokens.text,
                  paddingHorizontal: spacing.md,
                }}
              />
              <TextInput
                accessibilityLabel={t('marketBodyHint')}
                placeholder={t('marketBodyHint')}
                placeholderTextColor={tokens.muted}
                value={body}
                onChangeText={setBody}
                multiline
                style={{
                  minHeight: touchTarget * 2,
                  borderWidth: 1,
                  borderColor: tokens.border,
                  borderRadius: radius.md,
                  color: tokens.text,
                  paddingHorizontal: spacing.md,
                }}
              />
              <TextInput
                accessibilityLabel={t('marketPriceHint')}
                placeholder={t('marketPriceHint')}
                placeholderTextColor={tokens.muted}
                value={price}
                onChangeText={setPrice}
                keyboardType="number-pad"
                editable={!free}
                style={{
                  minHeight: touchTarget,
                  borderWidth: 1,
                  borderColor: tokens.border,
                  borderRadius: radius.md,
                  color: tokens.text,
                  paddingHorizontal: spacing.md,
                }}
              />
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: free }}
                accessibilityLabel={t('marketFree')}
                onPress={() => setFree((value) => !value)}
                style={{ minHeight: touchTarget, justifyContent: 'center' }}
              >
                <AppText tokens={tokens}>
                  {free ? '☑' : '☐'} {t('marketFree')}
                </AppText>
              </Pressable>
              <AppText tokens={tokens} size="sm" weight="semibold">
                {t('feedCondition')}
              </AppText>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                {listingConditions.map((item) => (
                  <AppButton
                    key={item}
                    tokens={tokens}
                    variant={condition === item ? 'primary' : 'secondary'}
                    label={t(conditionKey[item])}
                    onPress={() => setCondition(item)}
                  />
                ))}
              </View>
              <TextInput
                accessibilityLabel={t('feedDefectNote')}
                placeholder={t('feedDefectNote')}
                placeholderTextColor={tokens.muted}
                value={defect}
                onChangeText={setDefect}
                style={{
                  minHeight: touchTarget,
                  borderWidth: 1,
                  borderColor: tokens.border,
                  borderRadius: radius.md,
                  color: tokens.text,
                  paddingHorizontal: spacing.md,
                }}
              />
              {photosEnabled ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                  <AppButton tokens={tokens} variant="secondary" label={t('marketPickPhoto')} onPress={() => void startPhoto('gallery')} />
                  <AppButton tokens={tokens} variant="secondary" label={t('marketPickCamera')} onPress={() => void startPhoto('camera')} />
                </View>
              ) : null}
              {photoPrompt ? (
                <View style={{ gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, backgroundColor: tokens.surface }}>
                  <AppText tokens={tokens}>
                    {photoPrompt === 'camera' ? t('marketCameraExplain') : t('marketPhotoExplain')}
                  </AppText>
                  <AppButton tokens={tokens} label={t('marketPhotoContinue')} onPress={() => void finishPhoto(photoPrompt)} />
                </View>
              ) : null}
              {photoDenied ? (
                <View style={{ gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, backgroundColor: tokens.surface }}>
                  <AppText tokens={tokens}>{t('marketPhotoDenied')}</AppText>
                  <AppButton tokens={tokens} variant="secondary" label={t('marketOpenSettings')} onPress={() => void openAppSettings()} />
                  <AppButton tokens={tokens} label={t('marketListWithoutPhoto')} onPress={continueWithoutPhoto} />
                </View>
              ) : null}
              {photos.length > 0 ? (
                <AppText tokens={tokens} size="sm">
                  {t('marketPhotoAdded')} {photos.length}/4
                  {photoLimited ? ` ${t('marketPhotoLimited')}` : ''}
                </AppText>
              ) : null}
              {safetyChecklistIds.map((item) => (
                <AppText key={item} tokens={tokens} size="sm">
                  {item === 'no_card_iban' ? t('feedSafetyIban') : item === 'no_prepayment' ? t('feedSafetyPrepay') : t('feedSafetyPublic')}
                </AppText>
              ))}
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: safety }}
                accessibilityLabel={t('marketSafetyAck')}
                onPress={() => setSafety((value) => !value)}
                style={{ minHeight: touchTarget, justifyContent: 'center' }}
              >
                <AppText tokens={tokens}>
                  {safety ? '☑' : '☐'} {t('marketSafetyAck')}
                </AppText>
              </Pressable>
              <AppButton tokens={tokens} label={t('marketPublish')} onPress={() => void publish()} />
            </View>
          ) : null}
          {message ? <AppText tokens={tokens}>{message}</AppText> : null}
          {status === 'empty' ? (
            <AppText tokens={tokens} tone="muted">
              {t('marketEmpty')}
            </AppText>
          ) : null}
        </View>
      }
      renderItem={({ item }) => (
        <View style={{ padding: spacing.md, borderRadius: radius.md, backgroundColor: tokens.surface, gap: spacing.xs }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${item.title} ${t('marketDetail')}`}
            onPress={() => setDetail(item)}
            style={{ minHeight: touchTarget, gap: spacing.xs }}
          >
            <AppText tokens={tokens} weight="semibold">
              {item.title}
            </AppText>
            <AppText tokens={tokens} size="sm">
              {priceLabel(item)}
            </AppText>
          </Pressable>
          {detail?.id === item.id ? (
            <View style={{ gap: spacing.xs }}>
              <AppText tokens={tokens} weight="semibold">
                {t('marketDetail')}
              </AppText>
              <AppText tokens={tokens}>{priceLabel(item)}</AppText>
              {item.photos?.length ? (
                <AppText tokens={tokens} size="sm">
                  {t('marketPhotoCount')}: {item.photos.length}
                </AppText>
              ) : null}
            </View>
          ) : null}
          <AppText tokens={tokens} size="sm">
            {t(categoryKey[item.category])} · {t(conditionKey[item.condition])}
          </AppText>
          <AppText tokens={tokens}>{item.text}</AppText>
          {item.defectNote ? (
            <AppText tokens={tokens} size="sm" tone="muted">
              {item.defectNote}
            </AppText>
          ) : null}
          <AppButton tokens={tokens} variant="secondary" label={t('marketMessage')} onPress={() => setActive(item)} />
          {active?.id === item.id ? (
            <View style={{ gap: spacing.sm }}>
              {safetyChecklistIds.map((check) => (
                <AppText key={check} tokens={tokens} size="sm">
                  {check === 'no_card_iban' ? t('feedSafetyIban') : check === 'no_prepayment' ? t('feedSafetyPrepay') : t('feedSafetyPublic')}
                </AppText>
              ))}
              <TextInput
                accessibilityLabel={t('marketMessageHint')}
                placeholder={t('marketMessageHint')}
                placeholderTextColor={tokens.muted}
                value={draft}
                onChangeText={setDraft}
                style={{
                  minHeight: touchTarget,
                  borderWidth: 1,
                  borderColor: tokens.border,
                  borderRadius: radius.md,
                  color: tokens.text,
                  paddingHorizontal: spacing.md,
                }}
              />
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: messageSafety }}
                accessibilityLabel={t('marketSafetyAck')}
                onPress={() => setMessageSafety((value) => !value)}
                style={{ minHeight: touchTarget, justifyContent: 'center' }}
              >
                <AppText tokens={tokens}>
                  {messageSafety ? '☑' : '☐'} {t('marketSafetyAck')}
                </AppText>
              </Pressable>
              <AppButton tokens={tokens} label={t('marketSend')} onPress={() => void sendMessage()} />
            </View>
          ) : null}
        </View>
      )}
    />
  );
}
