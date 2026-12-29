import { touchTarget, type ThemeTokens } from '@medsight/shared';
import { Pressable } from 'react-native';

import { handleAppBack } from '@/components/shell/route-history';
import { Glyph } from '@/components/ui/glyph';
import { useCopy } from '@/i18n/use-copy';

export function AppBackButton({ tokens, onPress }: { tokens: ThemeTokens; onPress?: () => void }) {
  const { t } = useCopy();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('back')}
      onPress={
        onPress ??
        (() => {
          handleAppBack(() => false);
        })
      }
      style={{ minWidth: touchTarget, minHeight: touchTarget, justifyContent: 'center' }}
    >
      <Glyph name="back" tokens={tokens} />
    </Pressable>
  );
}
