import type { ThemeTokens } from '@medsight/shared';
import { Component, Suspense, lazy, useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { AppButton } from '@/components/ui/app-button';
import { AppText } from '@/components/ui/app-text';
import { useCopy } from '@/i18n/use-copy';
import { importPlantCellScreen, type PlantCellScreenModule } from '@/screens/plant-cell-loader';

export { importPlantCellScreen };

function createLazyScreen(loadScreen: () => Promise<PlantCellScreenModule>) {
  return lazy(async () => {
    const mod = await loadScreen();
    return { default: mod.PlantCellScreen };
  });
}

class PlantCellLoadBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  render(): ReactNode {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export function PlantCellGate({
  tokens,
  loadScreen = importPlantCellScreen,
}: {
  tokens: ThemeTokens;
  loadScreen?: () => Promise<PlantCellScreenModule>;
}) {
  const { t } = useCopy();
  const [attempt, setAttempt] = useState(0);
  const [LazyScreen, setLazyScreen] = useState(() => createLazyScreen(loadScreen));

  const errorView = (
    <View style={{ flex: 1, justifyContent: 'center', padding: 24, gap: 12, backgroundColor: tokens.bg }}>
      <AppText tokens={tokens}>{t('plantCellLoadError')}</AppText>
      <AppButton
        tokens={tokens}
        label={t('plantCellRetry')}
        onPress={() => {
          setLazyScreen(() => createLazyScreen(loadScreen));
          setAttempt((value) => value + 1);
        }}
      />
    </View>
  );

  return (
    <PlantCellLoadBoundary key={attempt} fallback={errorView}>
      <Suspense
        fallback={
          <View style={{ flex: 1, justifyContent: 'center', padding: 24, backgroundColor: tokens.bg }}>
            <AppText tokens={tokens}>{t('loading')}</AppText>
          </View>
        }
      >
        <LazyScreen tokens={tokens} />
      </Suspense>
    </PlantCellLoadBoundary>
  );
}
