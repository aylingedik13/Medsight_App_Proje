import { seedRadarCatalog, type RadarRawItem } from '@medsight/shared';

export type FinsightAdapter = {
  scan: () => Promise<RadarRawItem[]>;
};

export function createMockFinsightAdapter(items: RadarRawItem[] = seedRadarCatalog): FinsightAdapter {
  return {
    async scan() {
      return items.map((item) => ({ ...item }));
    },
  };
}
