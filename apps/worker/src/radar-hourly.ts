import { scanRadarCatalog, seedRadarCatalog, type RadarRawItem } from '@medsight/shared';

export function runRadarHourlyScan(raw: RadarRawItem[] = seedRadarCatalog, nowMs = Date.now()) {
  const published = scanRadarCatalog(raw, nowMs);
  return {
    published,
    dropped: raw.length - published.length,
  };
}
