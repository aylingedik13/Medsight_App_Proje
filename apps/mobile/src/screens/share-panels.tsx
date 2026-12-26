import {
  listingConditions,
  radius,
  safetyChecklistIds,
  spacing,
  touchTarget,
  type ListingCondition,
  type MessageKey,
  type SafetyChecklistId,
  type ThemeTokens,
} from '@medsight/shared';
import { Pressable, TextInput, View } from 'react-native';

import { AppButton } from '@/components/ui/app-button';
import { AppText } from '@/components/ui/app-text';
import { useCopy } from '@/i18n/use-copy';

const conditionKey: Record<ListingCondition, MessageKey> = {
  unused: 'feedConditionUnused',
  like_new: 'feedConditionLikeNew',
  lightly_used: 'feedConditionLight',
  worn: 'feedConditionWorn',
};

const safetyKey: Record<SafetyChecklistId, MessageKey> = {
  no_card_iban: 'feedSafetyIban',
  no_prepayment: 'feedSafetyPrepay',
  public_meetup: 'feedSafetyPublic',
};

const reportTargetKey = {
  post: 'feedReportPost',
  comment: 'feedReportComment',
  listing: 'feedReportListing',
  profile: 'feedReportProfile',
} as const;

export const reportCategoryKeys: Array<{ category: string; key: MessageKey }> = [
  { category: 'spam_fraud', key: 'feedReportSpam' },
  { category: 'pii', key: 'feedReportPii' },
  { category: 'misleading_health', key: 'feedReportHealth' },
  { category: 'harassment', key: 'feedReportHarass' },
  { category: 'banned_product', key: 'feedReportBanned' },
];

function inputStyle(tokens: ThemeTokens) {
  return {
    minHeight: touchTarget,
    borderWidth: 1,
    borderColor: tokens.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    color: tokens.text,
  } as const;
}

export function SafetyChecklist({
  tokens,
  acknowledged,
  onToggle,
}: {
  tokens: ThemeTokens;
  acknowledged: boolean;
  onToggle: () => void;
}) {
  const { t } = useCopy();
  return (
    <View
      style={{
        gap: spacing.sm,
        padding: spacing.md,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: tokens.border,
        backgroundColor: tokens.warningBg,
      }}
    >
      <AppText tokens={tokens} weight="semibold" style={{ color: tokens.warningText }}>
        {t('feedSafetyTitle')}
      </AppText>
      {safetyChecklistIds.map((id) => (
        <AppText key={id} tokens={tokens} size="sm" style={{ color: tokens.warningText }}>
          {t(safetyKey[id])}
        </AppText>
      ))}
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: acknowledged }}
        accessibilityLabel={t('feedSafetyAck')}
        onPress={onToggle}
        style={{ minHeight: touchTarget, justifyContent: 'center' }}
      >
        <AppText tokens={tokens} size="sm">
          {acknowledged ? '☑' : '☐'} {t('feedSafetyAck')}
        </AppText>
      </Pressable>
    </View>
  );
}

export function ListingComposer({
  tokens,
  title,
  body,
  condition,
  defect,
  safetyAck,
  onTitle,
  onBody,
  onCondition,
  onDefect,
  onSafety,
  onPublish,
}: {
  tokens: ThemeTokens;
  title: string;
  body: string;
  condition: ListingCondition | null;
  defect: string;
  safetyAck: boolean;
  onTitle: (value: string) => void;
  onBody: (value: string) => void;
  onCondition: (value: ListingCondition) => void;
  onDefect: (value: string) => void;
  onSafety: () => void;
  onPublish: () => void;
}) {
  const { t } = useCopy();
  return (
    <View style={{ gap: spacing.sm }}>
      <AppText tokens={tokens} weight="semibold">
        {t('feedListings')}
      </AppText>
      <TextInput
        accessibilityLabel={t('feedListingTitle')}
        placeholder={t('feedListingTitle')}
        placeholderTextColor={tokens.muted}
        value={title}
        onChangeText={onTitle}
        style={inputStyle(tokens)}
      />
      <TextInput
        accessibilityLabel={t('feedListingBody')}
        placeholder={t('feedListingBody')}
        placeholderTextColor={tokens.muted}
        value={body}
        onChangeText={onBody}
        multiline
        style={{ ...inputStyle(tokens), minHeight: touchTarget * 2 }}
      />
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
            onPress={() => onCondition(item)}
          />
        ))}
      </View>
      <TextInput
        accessibilityLabel={t('feedDefectNote')}
        placeholder={t('feedDefectNote')}
        placeholderTextColor={tokens.muted}
        value={defect}
        onChangeText={onDefect}
        style={inputStyle(tokens)}
      />
      <SafetyChecklist tokens={tokens} acknowledged={safetyAck} onToggle={onSafety} />
      <AppButton tokens={tokens} label={t('feedListingPublish')} onPress={onPublish} />
    </View>
  );
}

export function ListingMessageComposer({
  tokens,
  draft,
  safetyAck,
  onDraft,
  onSafety,
  onSend,
}: {
  tokens: ThemeTokens;
  draft: string;
  safetyAck: boolean;
  onDraft: (value: string) => void;
  onSafety: () => void;
  onSend: () => void;
}) {
  const { t } = useCopy();
  return (
    <View style={{ gap: spacing.sm }}>
      <AppText tokens={tokens} weight="semibold">
        {t('feedListingMessage')}
      </AppText>
      <SafetyChecklist tokens={tokens} acknowledged={safetyAck} onToggle={onSafety} />
      <TextInput
        accessibilityLabel={t('feedListingMessage')}
        placeholder={t('feedListingMessage')}
        placeholderTextColor={tokens.muted}
        value={draft}
        onChangeText={onDraft}
        style={inputStyle(tokens)}
      />
      <AppButton tokens={tokens} label={t('feedListingSend')} onPress={onSend} />
    </View>
  );
}

export function ReportScreen({
  tokens,
  targetType,
  onTargetType,
  onCategory,
}: {
  tokens: ThemeTokens;
  targetType: 'post' | 'comment' | 'listing' | 'profile';
  onTargetType: (value: 'post' | 'comment' | 'listing' | 'profile') => void;
  onCategory: (category: string) => void;
}) {
  const { t } = useCopy();
  return (
    <View style={{ gap: spacing.sm }}>
      <AppText tokens={tokens} weight="semibold">
        {t('feedReportScreen')}
      </AppText>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {(['post', 'comment', 'listing', 'profile'] as const).map((item) => (
          <AppButton
            key={item}
            tokens={tokens}
            variant={targetType === item ? 'primary' : 'secondary'}
            label={t(reportTargetKey[item])}
            onPress={() => onTargetType(item)}
          />
        ))}
      </View>
      {reportCategoryKeys.map((item) => (
        <AppButton
          key={item.category}
          tokens={tokens}
          variant="secondary"
          label={t(item.key)}
          onPress={() => onCategory(item.category)}
        />
      ))}
    </View>
  );
}

export function BlockScreen({
  tokens,
  username,
  confirmed,
  onConfirm,
  onBlock,
  onMute,
}: {
  tokens: ThemeTokens;
  username: string;
  confirmed: boolean;
  onConfirm: () => void;
  onBlock: () => void;
  onMute: () => void;
}) {
  const { t } = useCopy();
  return (
    <View style={{ gap: spacing.sm }}>
      <AppText tokens={tokens} weight="semibold">
        {t('feedBlockScreen')}
      </AppText>
      <AppText tokens={tokens}>@{username}</AppText>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: confirmed }}
        accessibilityLabel={t('feedBlockConfirm')}
        onPress={onConfirm}
        style={{ minHeight: touchTarget, justifyContent: 'center' }}
      >
        <AppText tokens={tokens} size="sm">
          {confirmed ? '☑' : '☐'} {t('feedBlockConfirm')}
        </AppText>
      </Pressable>
      {confirmed ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          <AppButton tokens={tokens} label={t('feedBlockDo')} onPress={onBlock} />
          <AppButton tokens={tokens} variant="secondary" label={t('feedMuteDo')} onPress={onMute} />
        </View>
      ) : null}
    </View>
  );
}
