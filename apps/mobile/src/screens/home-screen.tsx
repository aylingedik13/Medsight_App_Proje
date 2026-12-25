import { feedChips, radius, spacing, touchTarget, type FeedChipId, type ThemeTokens } from '@medsight/shared';
import { Pressable, ScrollView, View } from 'react-native';

import { AppButton } from '@/components/ui/app-button';
import { AppText } from '@/components/ui/app-text';
import { ScreenState } from '@/components/ui/screen-state';
import { useCopy } from '@/i18n/use-copy';
import { useAppStore } from '@/state/app-store';

const chipKey: Record<FeedChipId, 'chipAll' | 'chipFollowing' | 'chipCase' | 'chipAnimation' | 'chipArticle'> = {
  all: 'chipAll',
  following: 'chipFollowing',
  case: 'chipCase',
  animation: 'chipAnimation',
  article: 'chipArticle',
};

export function HomeScreen({ tokens }: { tokens: ThemeTokens }) {
  const { t } = useCopy();
  const chip = useAppStore((state) => state.feedChip);
  const setFeedChip = useAppStore((state) => state.setFeedChip);
  const status = useAppStore((state) => state.screenStatus);
  const setScreenStatus = useAppStore((state) => state.setScreenStatus);

  if (status !== 'ready' && status !== 'offline') {
    return <ScreenState tokens={tokens} status={status} onRetry={() => setScreenStatus('ready')} />;
  }

  const showAnimation = chip === 'all' || chip === 'animation' || chip === 'following';
  const showCase = chip === 'all' || chip === 'case';

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: spacing.xl, gap: spacing.md }}>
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
                borderColor: tokens.border,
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

      {showAnimation ? <FeedCard tokens={tokens} kind="animation" /> : null}
      {showCase ? <FeedCard tokens={tokens} kind="case" /> : null}
      {!showAnimation && !showCase ? (
        <ScreenState tokens={tokens} status="empty" />
      ) : null}
    </ScrollView>
  );
}

function FeedCard({ tokens, kind }: { tokens: ThemeTokens; kind: 'animation' | 'case' }) {
  const { t } = useCopy();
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
            backgroundColor: tokens.accentSoft,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <AppText tokens={tokens} size="sm" weight="semibold">
            AY
          </AppText>
        </View>
        <View style={{ flex: 1, minWidth: 140 }}>
          <AppText tokens={tokens} weight="semibold">
            {t('placeholderUser')}
          </AppText>
          <AppText tokens={tokens} tone="muted" size="sm">
            {t('placeholderBranch')} · {t('academicApproved')}
          </AppText>
        </View>
        <AppButton tokens={tokens} variant="ghost" label={t('follow')} onPress={() => undefined} />
      </View>
      <View
        style={{
          minHeight: 160,
          backgroundColor: kind === 'case' ? tokens.sensitiveBg : tokens.cardMedia,
          alignItems: 'center',
          justifyContent: 'center',
          padding: spacing.lg,
          gap: spacing.sm,
        }}
      >
        <AppText tokens={tokens} size="sm" style={{ color: tokens.sensitiveText }}>
          {kind === 'case' ? t('chipCase') : t('chipAnimation')}
        </AppText>
        {kind === 'case' ? (
          <>
            <AppText tokens={tokens} weight="semibold" style={{ color: tokens.sensitiveText }}>
              {t('sampleCaseTitle')}
            </AppText>
            <AppText tokens={tokens} size="sm" style={{ color: tokens.sensitiveText }}>
              {t('sampleCaseBody')}
            </AppText>
            <AppButton tokens={tokens} variant="secondary" label={t('viewSensitive')} onPress={() => undefined} />
          </>
        ) : (
          <AppText tokens={tokens} size="xl" style={{ color: tokens.sensitiveText }}>
            ▶
          </AppText>
        )}
      </View>
      <View style={{ padding: spacing.md, gap: spacing.sm }}>
        <AppText tokens={tokens} weight="bold">
          {kind === 'case' ? t('sampleCaseTitle') : t('sampleAnimationTitle')}
        </AppText>
        <AppText tokens={tokens} tone="muted" size="sm">
          {t('sourceLine')}
        </AppText>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md }}>
          {[t('likes'), t('comments'), t('save'), t('share')].map((label) => (
            <Pressable
              key={label}
              accessibilityRole="button"
              accessibilityLabel={label}
              style={{ minWidth: touchTarget, minHeight: touchTarget, justifyContent: 'center' }}
            >
              <AppText tokens={tokens} size="sm">
                {label}
              </AppText>
            </Pressable>
          ))}
        </View>
      </View>
    </View>
  );
}
