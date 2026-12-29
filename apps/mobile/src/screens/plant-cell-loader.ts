import type { ThemeTokens } from '@medsight/shared';
import type { ComponentType } from 'react';

export type PlantCellScreenModule = {
  PlantCellScreen: ComponentType<{ tokens: ThemeTokens }>;
};

export function importPlantCellScreen(): Promise<PlantCellScreenModule> {
  return import('@/screens/plant-cell-screen');
}
