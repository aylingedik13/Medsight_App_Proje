import { runPoolQualityPass, type PoolQualityRecord } from '@medsight/shared';

export type HourlySource = {
  id: string;
  url: string;
  year: number;
  retracted: boolean;
  linkOk: boolean;
};

export function flagHourlySources(records: HourlySource[], now = Date.now()): string[] {
  const year = new Date(now).getUTCFullYear();
  return records
    .filter((record) => record.retracted || !record.linkOk || !record.url.startsWith('https://') || record.year > year)
    .map((record) => record.id);
}

export function runPoolQualityJob(records: PoolQualityRecord[], now = Date.now()) {
  return runPoolQualityPass(records, now);
}
