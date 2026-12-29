import { radius, spacing, touchTarget, type ThemeTokens } from '@medsight/shared';
import { useEffect, useRef, type ComponentRef } from 'react';
import { Modal, Platform, Pressable, ScrollView, View } from 'react-native';

import { AppButton } from '@/components/ui/app-button';
import { AppText } from '@/components/ui/app-text';
import { useCopy } from '@/i18n/use-copy';

export type SceneInfoSource = {
  text: string;
  lockTranslate?: boolean;
};

export function SceneAttributionText({ tokens, text }: { tokens: ThemeTokens; text: string }) {
  const ref = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const node = ref.current as unknown as { setAttribute?: (name: string, value: string) => void } | null;
    node?.setAttribute?.('translate', 'no');
    node?.setAttribute?.('class', 'notranslate');
  }, []);
  return (
    <View ref={ref}>
      <AppText tokens={tokens}>{text}</AppText>
    </View>
  );
}

export function SceneInfoButton({
  tokens,
  onPress,
}: {
  tokens: ThemeTokens;
  onPress: () => void;
}) {
  const { t } = useCopy();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('sceneInfo')}
      onPress={onPress}
      style={{
        minWidth: touchTarget,
        minHeight: touchTarget,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <AppText tokens={tokens} size="lg" weight="bold">
        ⓘ
      </AppText>
    </Pressable>
  );
}

export function SceneInfoPanel({
  tokens,
  visible,
  explanations,
  sources,
  onClose,
}: {
  tokens: ThemeTokens;
  visible: boolean;
  explanations: string[];
  sources: SceneInfoSource[];
  onClose: () => void;
}) {
  const { t } = useCopy();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} accessibilityViewIsModal>
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(10,25,47,0.35)' }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('close')}
          onPress={onClose}
          style={{ flex: 1 }}
        />
        <View
          style={{
            backgroundColor: tokens.surface,
            borderTopLeftRadius: radius.lg,
            borderTopRightRadius: radius.lg,
            padding: spacing.md,
            gap: spacing.sm,
            maxHeight: '70%',
          }}
        >
          <ScrollView contentContainerStyle={{ gap: spacing.sm, paddingBottom: spacing.sm }}>
            {explanations.map((line) => (
              <AppText key={line} tokens={tokens} size="sm">
                {line}
              </AppText>
            ))}
            {sources.length > 0 ? (
              <View style={{ gap: spacing.sm }}>
                <AppText tokens={tokens} weight="semibold">
                  {t('anatomySourcePrefix')}
                </AppText>
                {sources.map((item) =>
                  item.lockTranslate ? (
                    <SceneAttributionText key={item.text} tokens={tokens} text={item.text} />
                  ) : (
                    <AppText key={item.text} tokens={tokens} size="sm">
                      {item.text}
                    </AppText>
                  ),
                )}
              </View>
            ) : null}
          </ScrollView>
          <AppButton tokens={tokens} variant="secondary" label={t('close')} onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}
