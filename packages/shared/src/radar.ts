import { z } from 'zod';
import { localeTag } from './i18n.ts';

export const RADAR_SCHEMA_VERSION = 1 as const;
export const RADAR_PAGE_SIZE = 10;

export const radarNewsKinds = ['saglik_yeniligi', 'yurt_ici_duyuru'] as const;
export const radarOpportunityKinds = ['burs', 'staj', 'konferans'] as const;
export const radarScopes = ['yurt_ici', 'yurt_disi'] as const;
export const newsFilterIds = ['all', 'domestic', 'abroad', 'branch'] as const;

export type RadarNewsKind = (typeof radarNewsKinds)[number];
export type RadarOpportunityKind = (typeof radarOpportunityKinds)[number];
export type RadarScope = (typeof radarScopes)[number];
export type NewsFilterId = (typeof newsFilterIds)[number];

export const RADAR_UNVERIFIED = 'Kaynağı doğrulanamayan içerik yayınlanmaz.';
export const RADAR_UNLABELED_SPONSORED = 'Sponsorlu içerik etiketsiz yayınlanamaz.';
export const RADAR_DEADLINE_PASSED = 'Son başvuru tarihi geçmiş.';
export const RADAR_NOTIFY_DUPLICATE = 'Bu içerik daha önce bildirildi.';
export const RADAR_NOTIFY_CHANNEL_MISMATCH = 'Bildirim türü içerikle uyuşmuyor.';
export const RADAR_DAILY_NOTIFY_LIMIT = 5;
export const RADAR_DEADLINE_REMINDER_DAYS = 7;
export const RADAR_QUIET_START_HOUR = 22;
export const RADAR_QUIET_END_HOUR = 8;
export const radarNotifyChannels = ['news', 'opportunity'] as const;
export const radarNotifyPurposes = ['new', 'deadline'] as const;

export type RadarNotifyChannel = (typeof radarNotifyChannels)[number];
export type RadarNotifyPurpose = (typeof radarNotifyPurposes)[number];

const httpsUrl = z
  .string()
  .url()
  .refine((value) => value.startsWith('https://'), 'Kaynak bağlantısı https olmalıdır');

export const radarRawItemSchema = z.object({
  schema_version: z.literal(RADAR_SCHEMA_VERSION),
  id: z.string().min(1),
  fingerprint: z.string().min(1),
  channel: z.enum(['news', 'opportunity']),
  kind: z.enum(['saglik_yeniligi', 'yurt_ici_duyuru', 'burs', 'staj', 'konferans']),
  title: z.string().min(1),
  sourceName: z.string().min(1),
  sourceUrl: z.string().min(1),
  publishedAt: z.string().min(1),
  country: z.string().min(1),
  scope: z.enum(radarScopes),
  branch: z.string().min(1),
  lang: z.enum(['tr', 'en']),
  verified: z.boolean(),
  sponsored: z.boolean(),
  labeledSponsored: z.boolean(),
  institution: z.string().optional(),
  deadlineAt: z.string().nullable().optional(),
  timeZone: z.string().min(1),
});

export type RadarRawItem = z.infer<typeof radarRawItemSchema>;

export const newsListQuerySchema = z.object({
  schema_version: z.literal(RADAR_SCHEMA_VERSION).optional(),
  filter: z.enum(newsFilterIds).default('all'),
  source: z.string().optional(),
  cursor: z.string().optional(),
  timeZone: z.string().optional(),
  locale: z.string().optional(),
});

export const opportunityListQuerySchema = z.object({
  schema_version: z.literal(RADAR_SCHEMA_VERSION).optional(),
  cursor: z.string().optional(),
  timeZone: z.string().optional(),
  locale: z.string().optional(),
});

export const radarPrefsSchema = z.object({
  schema_version: z.literal(RADAR_SCHEMA_VERSION),
  newsEnabled: z.boolean(),
  opportunityEnabled: z.boolean(),
  notifyPermission: z.enum(['unknown', 'granted', 'denied']),
  calendarPermission: z.enum(['unknown', 'granted', 'denied']),
  quietHours: z.boolean().optional(),
  timeZone: z.string().min(1).optional(),
});

export const radarNotifySchema = z.object({
  schema_version: z.literal(RADAR_SCHEMA_VERSION),
  itemId: z.string().min(1),
  channel: z.enum(radarNotifyChannels),
  purpose: z.enum(radarNotifyPurposes).optional().default('new'),
});

export const radarCalendarSchema = z.object({
  schema_version: z.literal(RADAR_SCHEMA_VERSION),
  timeZone: z.string().min(1),
});

export type RadarPrefs = z.infer<typeof radarPrefsSchema>;
export type NewsListQuery = z.infer<typeof newsListQuerySchema>;
export type OpportunityListQuery = z.infer<typeof opportunityListQuerySchema>;

export type RadarPublishedItem = RadarRawItem & {
  expired: boolean;
  translationSummary: boolean;
};

export function radarDedupeKey(item: Pick<RadarRawItem, 'fingerprint' | 'sourceUrl'>): string {
  return `${item.fingerprint.trim().toLocaleLowerCase('en')}|${item.sourceUrl.trim().toLocaleLowerCase('en')}`;
}

export function sourceIsVerified(item: Pick<RadarRawItem, 'verified' | 'sourceName' | 'sourceUrl'>): boolean {
  return item.verified && item.sourceName.trim().length > 0 && httpsUrl.safeParse(item.sourceUrl).success;
}

export function canPublishRadarItem(
  item: RadarRawItem,
): { ok: true } | { ok: false; reason: 'unverified' | 'unlabeled_sponsored' | 'invalid' } {
  const parsed = radarRawItemSchema.safeParse(item);
  if (!parsed.success) return { ok: false, reason: 'invalid' };
  if (!sourceIsVerified(item)) return { ok: false, reason: 'unverified' };
  if (item.sponsored && !item.labeledSponsored) return { ok: false, reason: 'unlabeled_sponsored' };
  if (item.channel === 'news' && !(radarNewsKinds as readonly string[]).includes(item.kind)) {
    return { ok: false, reason: 'invalid' };
  }
  if (item.channel === 'opportunity' && !(radarOpportunityKinds as readonly string[]).includes(item.kind)) {
    return { ok: false, reason: 'invalid' };
  }
  return { ok: true };
}

export function dedupeRadarItems(items: RadarRawItem[]): RadarRawItem[] {
  const seen = new Set<string>();
  const unique: RadarRawItem[] = [];
  for (const item of items) {
    const key = radarDedupeKey(item);
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(item);
  }
  return unique;
}

export function isDeadlinePassed(deadlineAt: string | null | undefined, nowMs: number): boolean {
  if (!deadlineAt) return false;
  const deadline = Date.parse(deadlineAt);
  if (Number.isNaN(deadline)) return true;
  return nowMs > deadline;
}

export function zonedOffsetMinutes(iso: string, timeZone: string): number {
  const date = new Date(iso);
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((part) => part.type === type)?.value ?? '0');
  const asUtc = Date.UTC(value('year'), value('month') - 1, value('day'), value('hour'), value('minute'), value('second'));
  return Math.round((asUtc - date.getTime()) / 60000);
}

export function formatRadarDate(iso: string, timeZone: string, locale: string): string {
  return new Intl.DateTimeFormat(localeTag(locale), {
    timeZone,
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

export function shouldNotifyOnce(itemId: string, alreadyNotified: ReadonlySet<string>): boolean {
  return !alreadyNotified.has(itemId);
}

export function radarNotifyDedupeKey(
  channel: RadarNotifyChannel,
  itemId: string,
  purpose: RadarNotifyPurpose = 'new',
): string {
  return `${channel}:${itemId}:${purpose}`;
}

export function radarNotifyRoute(channel: RadarNotifyChannel): 'news' | 'opportunities' {
  return channel === 'news' ? 'news' : 'opportunities';
}

export function radarMatchesBranch(itemBranch: string, userBranch: string): boolean {
  return itemBranch.trim() === userBranch.trim();
}

export function radarHourInZone(nowMs: number, timeZone: string): number {
  const hour = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(nowMs));
  return Number(hour);
}

export function isRadarQuietHour(nowMs: number, timeZone: string, quietHours: boolean): boolean {
  if (!quietHours) return false;
  const hour = radarHourInZone(nowMs, timeZone);
  return hour >= RADAR_QUIET_START_HOUR || hour < RADAR_QUIET_END_HOUR;
}

export function radarDayKey(nowMs: number, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(nowMs));
}

export function isDeadlineReminderDue(
  deadlineAt: string | null | undefined,
  nowMs: number,
  reminderDays = RADAR_DEADLINE_REMINDER_DAYS,
): boolean {
  if (!deadlineAt) return false;
  if (isDeadlinePassed(deadlineAt, nowMs)) return false;
  const deadline = Date.parse(deadlineAt);
  if (Number.isNaN(deadline)) return false;
  const daysLeft = (deadline - nowMs) / 86_400_000;
  return daysLeft >= 0 && daysLeft <= reminderDays;
}

export function publishRadarCatalog(raw: RadarRawItem[], nowMs: number): RadarPublishedItem[] {
  return dedupeRadarItems(raw)
    .filter((item) => canPublishRadarItem(item).ok)
    .map((item) => ({
      ...item,
      expired: item.channel === 'opportunity' ? isDeadlinePassed(item.deadlineAt, nowMs) : false,
      translationSummary: item.lang === 'en',
    }));
}

export function paginateRadar<T extends { id: string }>(
  items: T[],
  cursor: string | undefined,
  pageSize = RADAR_PAGE_SIZE,
): { items: T[]; nextCursor: string | null } {
  const start = cursor ? items.findIndex((item) => item.id === cursor) + 1 : 0;
  const slice = items.slice(Math.max(start, 0), Math.max(start, 0) + pageSize);
  const last = slice[slice.length - 1];
  const nextCursor = last && items[items.indexOf(last) + 1] ? last.id : null;
  return { items: slice, nextCursor };
}

function raw(item: Omit<RadarRawItem, 'schema_version'>): RadarRawItem {
  return { schema_version: RADAR_SCHEMA_VERSION, ...item };
}

export const seedRadarCatalog: RadarRawItem[] = [
  raw({
    id: 'news-tr-hygiene',
    fingerprint: 'who-hand-hygiene-2026',
    channel: 'news',
    kind: 'saglik_yeniligi',
    title: 'El hijyeni hatırlatması güncellendi',
    sourceName: 'MEDSIGHT Eğitim Kaynağı',
    sourceUrl: 'https://example.edu/news/hand-hygiene',
    publishedAt: '2026-12-20T08:00:00.000Z',
    country: 'TR',
    scope: 'yurt_ici',
    branch: 'nursing',
    lang: 'tr',
    verified: true,
    sponsored: false,
    labeledSponsored: false,
    timeZone: 'Europe/Istanbul',
  }),
  raw({
    id: 'news-en-cardio',
    fingerprint: 'esc-cardio-update-2026',
    channel: 'news',
    kind: 'saglik_yeniligi',
    title: 'Cardiac physiology teaching note',
    sourceName: 'MEDSIGHT Education Source',
    sourceUrl: 'https://example.edu/news/cardiac-note',
    publishedAt: '2026-12-18T15:30:00.000Z',
    country: 'EU',
    scope: 'yurt_disi',
    branch: 'medicine',
    lang: 'en',
    verified: true,
    sponsored: false,
    labeledSponsored: false,
    timeZone: 'Europe/Berlin',
  }),
  raw({
    id: 'news-sponsored',
    fingerprint: 'campus-fair-2026',
    channel: 'news',
    kind: 'yurt_ici_duyuru',
    title: 'Kampüs eğitim fuarı duyurusu',
    sourceName: 'MEDSIGHT Duyuru',
    sourceUrl: 'https://example.edu/news/campus-fair',
    publishedAt: '2026-12-15T10:00:00.000Z',
    country: 'TR',
    scope: 'yurt_ici',
    branch: 'nursing',
    lang: 'tr',
    verified: true,
    sponsored: true,
    labeledSponsored: true,
    timeZone: 'Europe/Istanbul',
  }),
  raw({
    id: 'news-tr-hygiene-dup',
    fingerprint: 'who-hand-hygiene-2026',
    channel: 'news',
    kind: 'saglik_yeniligi',
    title: 'El hijyeni hatırlatması güncellendi',
    sourceName: 'MEDSIGHT Eğitim Kaynağı',
    sourceUrl: 'https://example.edu/news/hand-hygiene',
    publishedAt: '2026-12-20T08:00:00.000Z',
    country: 'TR',
    scope: 'yurt_ici',
    branch: 'nursing',
    lang: 'tr',
    verified: true,
    sponsored: false,
    labeledSponsored: false,
    timeZone: 'Europe/Istanbul',
  }),
  raw({
    id: 'news-unverified',
    fingerprint: 'rumor-source-2026',
    channel: 'news',
    kind: 'saglik_yeniligi',
    title: 'Doğrulanmamış söylenti',
    sourceName: 'Bilinmeyen',
    sourceUrl: 'https://example.edu/news/unverified',
    publishedAt: '2026-12-21T08:00:00.000Z',
    country: 'TR',
    scope: 'yurt_ici',
    branch: 'nursing',
    lang: 'tr',
    verified: false,
    sponsored: false,
    labeledSponsored: false,
    timeZone: 'Europe/Istanbul',
  }),
  raw({
    id: 'news-unlabeled-ad',
    fingerprint: 'hidden-sponsor-2026',
    channel: 'news',
    kind: 'yurt_ici_duyuru',
    title: 'Etiketsiz sponsorlu duyuru',
    sourceName: 'MEDSIGHT Duyuru',
    sourceUrl: 'https://example.edu/news/hidden-ad',
    publishedAt: '2026-12-14T08:00:00.000Z',
    country: 'TR',
    scope: 'yurt_ici',
    branch: 'nursing',
    lang: 'tr',
    verified: true,
    sponsored: true,
    labeledSponsored: false,
    timeZone: 'Europe/Istanbul',
  }),
  raw({
    id: 'opp-burs-abroad',
    fingerprint: 'erasmus-nursing-2027',
    channel: 'opportunity',
    kind: 'burs',
    title: 'Hemşirelik yaz bursu',
    sourceName: 'MEDSIGHT Fırsat Kaynağı',
    sourceUrl: 'https://example.edu/opp/nursing-grant',
    publishedAt: '2026-12-01T08:00:00.000Z',
    country: 'DE',
    scope: 'yurt_disi',
    branch: 'nursing',
    lang: 'tr',
    verified: true,
    sponsored: false,
    labeledSponsored: false,
    institution: 'Örnek Üniversite',
    deadlineAt: '2027-03-01T21:00:00.000Z',
    timeZone: 'Europe/Berlin',
  }),
  raw({
    id: 'opp-staj-home',
    fingerprint: 'hospital-intern-2027',
    channel: 'opportunity',
    kind: 'staj',
    title: 'Klinik gözlem stajı',
    sourceName: 'MEDSIGHT Fırsat Kaynağı',
    sourceUrl: 'https://example.edu/opp/clinic-intern',
    publishedAt: '2026-12-02T08:00:00.000Z',
    country: 'TR',
    scope: 'yurt_ici',
    branch: 'nursing',
    lang: 'tr',
    verified: true,
    sponsored: false,
    labeledSponsored: false,
    institution: 'Örnek Hastane',
    deadlineAt: '2027-02-15T20:59:00.000Z',
    timeZone: 'Europe/Istanbul',
  }),
  raw({
    id: 'opp-konferans',
    fingerprint: 'edu-congress-2027',
    channel: 'opportunity',
    kind: 'konferans',
    title: 'Eğitim kongresi kaydı',
    sourceName: 'MEDSIGHT Fırsat Kaynağı',
    sourceUrl: 'https://example.edu/opp/edu-congress',
    publishedAt: '2026-12-03T08:00:00.000Z',
    country: 'NL',
    scope: 'yurt_disi',
    branch: 'medicine',
    lang: 'en',
    verified: true,
    sponsored: true,
    labeledSponsored: true,
    institution: 'Örnek Kongre',
    deadlineAt: '2027-04-10T16:00:00.000Z',
    timeZone: 'Europe/Amsterdam',
  }),
  raw({
    id: 'opp-expired',
    fingerprint: 'closed-grant-2026',
    channel: 'opportunity',
    kind: 'burs',
    title: 'Kapanmış başvuru bursu',
    sourceName: 'MEDSIGHT Fırsat Kaynağı',
    sourceUrl: 'https://example.edu/opp/closed-grant',
    publishedAt: '2026-10-01T08:00:00.000Z',
    country: 'TR',
    scope: 'yurt_ici',
    branch: 'nursing',
    lang: 'tr',
    verified: true,
    sponsored: false,
    labeledSponsored: false,
    institution: 'Örnek Kurum',
    deadlineAt: '2026-11-01T20:59:00.000Z',
    timeZone: 'Europe/Istanbul',
  }),
  raw({
    id: 'opp-unverified',
    fingerprint: 'unknown-grant-2027',
    channel: 'opportunity',
    kind: 'burs',
    title: 'Kaynağı belirsiz burs',
    sourceName: 'Bilinmeyen',
    sourceUrl: 'https://example.edu/opp/unknown',
    publishedAt: '2026-12-04T08:00:00.000Z',
    country: 'TR',
    scope: 'yurt_ici',
    branch: 'nursing',
    lang: 'tr',
    verified: false,
    sponsored: false,
    labeledSponsored: false,
    institution: 'Belirsiz',
    deadlineAt: '2027-01-01T00:00:00.000Z',
    timeZone: 'Europe/Istanbul',
  }),
];

export function scanRadarCatalog(rawItems: RadarRawItem[] = seedRadarCatalog, nowMs = Date.now()): RadarPublishedItem[] {
  return publishRadarCatalog(rawItems, nowMs);
}
