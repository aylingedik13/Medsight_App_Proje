import { languageCatalog, spacing, touchTarget, type ThemeTokens } from '@medsight/shared';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { Glyph } from '@/components/ui/glyph';
import { useCopy } from '@/i18n/use-copy';
import { useAppStore } from '@/state/app-store';

export function LanguagePicker({ tokens }: { tokens: ThemeTokens }) {
  const { t, locale } = useCopy();
  const setLocale = useAppStore((state) => state.setLocale);
  const [open, setOpen] = useState(false);

  return (
    <View style={{ alignItems: 'flex-end', gap: spacing.sm }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('languagePicker')}
        onPress={() => setOpen((value) => !value)}
        style={{
          minWidth: touchTarget,
          minHeight: touchTarget,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Glyph name="globe" tokens={tokens} />
      </Pressable>
      {open
        ? languageCatalog.map((item) => {
            const planned = item.status === 'planned';
            const label =
              item.id === 'tr' ? t('languageNameTr') : item.id === 'en' ? t('languageNameEn') : (item.nativeName ?? item.id);
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityState={{ disabled: planned, selected: locale === item.id }}
                accessibilityLabel={planned ? `${label} ${t('languageSoon')}` : label}
                disabled={planned}
                onPress={() => {
                  if (item.id === 'tr' || item.id === 'en') {
                    setLocale(item.id);
                    setOpen(false);
                  }
                }}
                style={{
                  minHeight: touchTarget,
                  justifyContent: 'center',
                  opacity: planned ? 0.6 : 1,
                }}
              >
                <AppText tokens={tokens} size="sm">
                  {planned ? `${label} · ${t('languageSoon')}` : label}
                </AppText>
              </Pressable>
            );
          })
        : null}
    </View>
  );
}
