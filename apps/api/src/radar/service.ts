import {
  RADAR_DAILY_NOTIFY_LIMIT,
  RADAR_DEADLINE_PASSED,
  RADAR_NOTIFY_CHANNEL_MISMATCH,
  RADAR_NOTIFY_DUPLICATE,
  RADAR_SCHEMA_VERSION,
  formatRadarDate,
  isDeadlinePassed,
  isDeadlineReminderDue,
  isRadarQuietHour,
  newsListQuerySchema,
  opportunityListQuerySchema,
  paginateRadar,
  radarCalendarSchema,
  radarDayKey,
  radarMatchesBranch,
  radarNotifyDedupeKey,
  radarNotifyRoute,
  radarNotifySchema,
  radarPrefsSchema,
  scanRadarCatalog,
  type RadarNotifyChannel,
  type RadarNotifyPurpose,
  type RadarPrefs,
  type RadarPublishedItem,
} from '@medsight/shared';
import type { IdentityService } from '../identity/service.ts';
import type { UserRecord } from '../identity/types.ts';
import { createMockFinsightAdapter, type FinsightAdapter } from './finsight.ts';

export class RadarError extends Error {
  readonly status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = 'RadarError';
    this.status = status;
  }
}

export type RadarMockNotification = {
  schema_version: typeof RADAR_SCHEMA_VERSION;
  id: string;
  itemId: string;
  channel: RadarNotifyChannel;
  purpose: RadarNotifyPurpose;
  category: RadarNotifyChannel;
  route: 'news' | 'opportunities';
  title: string;
  mock: true;
  createdAt: number;
};

const defaultPrefs: RadarPrefs = {
  schema_version: RADAR_SCHEMA_VERSION,
  newsEnabled: true,
  opportunityEnabled: true,
  notifyPermission: 'unknown',
  calendarPermission: 'unknown',
  quietHours: false,
  timeZone: 'Europe/Istanbul',
};

export function createRadarService(deps: {
  identity: IdentityService;
  finsight?: FinsightAdapter;
  now?: () => number;
}) {
  const now = deps.now ?? Date.now;
  const finsight = deps.finsight ?? createMockFinsightAdapter();
  let catalog: RadarPublishedItem[] = scanRadarCatalog(undefined, now());
  const prefs = new Map<string, RadarPrefs>();
  const notifiedNews = new Map<string, Set<string>>();
  const notifiedOpportunity = new Map<string, Set<string>>();
  const dailyCounts = new Map<string, number>();
  const inbox = new Map<string, RadarMockNotification[]>();
  const calendarAdds = new Map<string, Set<string>>();

  function requireUser(accessToken: string | undefined): UserRecord {
    return deps.identity.requireUser(accessToken).user;
  }

  function userPrefs(userId: string): RadarPrefs {
    return { ...defaultPrefs, ...prefs.get(userId) };
  }

  function view(item: RadarPublishedItem, timeZone: string, locale: string) {
    return {
      ...item,
      publishedLabel: formatRadarDate(item.publishedAt, timeZone, locale),
      deadlineLabel: item.deadlineAt ? formatRadarDate(item.deadlineAt, timeZone, locale) : null,
    };
  }

  function notifiedSet(userId: string, channel: RadarNotifyChannel): Set<string> {
    const store = channel === 'news' ? notifiedNews : notifiedOpportunity;
    const current = store.get(userId) ?? new Set<string>();
    store.set(userId, current);
    return current;
  }

  async function refresh() {
    const raw = await finsight.scan();
    catalog = scanRadarCatalog(raw, now());
  }

  const ready = refresh();

  return {
    ready,

    async scanHourly() {
      await refresh();
      return { schema_version: RADAR_SCHEMA_VERSION, count: catalog.length };
    },

    async listNews(accessToken: string | undefined, query: unknown) {
      await ready;
      const user = requireUser(accessToken);
      const parsed = newsListQuerySchema.parse(query ?? {});
      const timeZone = parsed.timeZone ?? 'Europe/Istanbul';
      let items = catalog.filter((item) => item.channel === 'news');
      if (parsed.filter === 'domestic') items = items.filter((item) => item.scope === 'yurt_ici');
      if (parsed.filter === 'abroad') items = items.filter((item) => item.scope === 'yurt_disi');
      if (parsed.filter === 'branch') items = items.filter((item) => item.branch === user.branch);
      if (parsed.source) items = items.filter((item) => item.sourceName === parsed.source);
      const page = paginateRadar(items, parsed.cursor);
      return {
        schema_version: RADAR_SCHEMA_VERSION,
        items: page.items.map((item) => view(item, timeZone, parsed.locale ?? 'tr')),
        nextCursor: page.nextCursor,
        sources: [...new Set(catalog.filter((item) => item.channel === 'news').map((item) => item.sourceName))],
      };
    },

    async listOpportunities(accessToken: string | undefined, query: unknown) {
      await ready;
      requireUser(accessToken);
      const parsed = opportunityListQuerySchema.parse(query ?? {});
      const timeZone = parsed.timeZone ?? 'Europe/Istanbul';
      const items = catalog.filter((item) => item.channel === 'opportunity');
      const page = paginateRadar(items, parsed.cursor);
      return {
        schema_version: RADAR_SCHEMA_VERSION,
        items: page.items.map((item) => view(item, timeZone, parsed.locale ?? 'tr')),
        nextCursor: page.nextCursor,
      };
    },

    getPrefs(accessToken: string | undefined) {
      const user = requireUser(accessToken);
      return userPrefs(user.id);
    },

    savePrefs(accessToken: string | undefined, body: unknown) {
      const user = requireUser(accessToken);
      const parsed = radarPrefsSchema.parse(body);
      const current = userPrefs(user.id);
      const next: RadarPrefs = {
        ...current,
        ...parsed,
        quietHours: parsed.quietHours ?? current.quietHours ?? false,
        timeZone: parsed.timeZone ?? current.timeZone ?? 'Europe/Istanbul',
      };
      prefs.set(user.id, next);
      return next;
    },

    listNotifications(accessToken: string | undefined) {
      const user = requireUser(accessToken);
      return {
        schema_version: RADAR_SCHEMA_VERSION,
        mock: true as const,
        items: inbox.get(user.id) ?? [],
      };
    },

    notify(accessToken: string | undefined, body: unknown) {
      const user = requireUser(accessToken);
      const parsed = radarNotifySchema.parse(body);
      const item = catalog.find((entry) => entry.id === parsed.itemId);
      if (!item) throw new RadarError('İçerik bulunamadı', 404);
      if (item.channel !== parsed.channel) {
        throw new RadarError(RADAR_NOTIFY_CHANNEL_MISMATCH, 400);
      }
      const current = userPrefs(user.id);
      const timeZone = current.timeZone ?? 'Europe/Istanbul';
      const channel = parsed.channel;
      const purpose = parsed.purpose ?? 'new';
      const base = {
        schema_version: RADAR_SCHEMA_VERSION,
        delivered: false as const,
        itemId: item.id,
        channel,
        purpose,
        category: channel,
        route: radarNotifyRoute(channel),
        mock: true as const,
      };
      if (current.notifyPermission === 'denied') {
        return { ...base, reason: 'permission_denied' };
      }
      if (channel === 'news' && !current.newsEnabled) {
        return { ...base, reason: 'pref_off' };
      }
      if (channel === 'opportunity' && !current.opportunityEnabled) {
        return { ...base, reason: 'pref_off' };
      }
      if (!radarMatchesBranch(item.branch, user.branch)) {
        return { ...base, reason: 'branch_mismatch' };
      }
      if (channel === 'opportunity' && isDeadlinePassed(item.deadlineAt, now())) {
        return { ...base, reason: 'expired' };
      }
      if (purpose === 'deadline') {
        if (channel !== 'opportunity' || !isDeadlineReminderDue(item.deadlineAt, now())) {
          return { ...base, reason: 'reminder_not_due' };
        }
      }
      if (isRadarQuietHour(now(), timeZone, current.quietHours === true)) {
        return { ...base, reason: 'quiet_hours' };
      }
      const dayCountKey = `${user.id}:${channel}:${radarDayKey(now(), timeZone)}`;
      const sentToday = dailyCounts.get(dayCountKey) ?? 0;
      if (sentToday >= RADAR_DAILY_NOTIFY_LIMIT) {
        return { ...base, reason: 'daily_limit' };
      }
      const seen = notifiedSet(user.id, channel);
      const dedupeKey = radarNotifyDedupeKey(channel, item.id, purpose);
      if (seen.has(dedupeKey)) {
        throw new RadarError(RADAR_NOTIFY_DUPLICATE, 409);
      }
      seen.add(dedupeKey);
      dailyCounts.set(dayCountKey, sentToday + 1);
      const record: RadarMockNotification = {
        schema_version: RADAR_SCHEMA_VERSION,
        id: `${user.id}:${dedupeKey}`,
        itemId: item.id,
        channel,
        purpose,
        category: channel,
        route: radarNotifyRoute(channel),
        title: item.title,
        mock: true,
        createdAt: now(),
      };
      inbox.set(user.id, [...(inbox.get(user.id) ?? []), record]);
      return {
        schema_version: RADAR_SCHEMA_VERSION,
        delivered: true as const,
        itemId: item.id,
        channel,
        purpose,
        category: channel,
        route: radarNotifyRoute(channel),
        mock: true as const,
      };
    },

    notifyScanOpportunity(item: {
      id: string;
      title: string;
      branch: string;
      department: string;
      deadlineAt: string | null;
    }) {
      const delivered: string[] = [];
      for (const user of deps.identity.store.listUsers()) {
        if (user.status !== 'active') continue;
        const current = userPrefs(user.id);
        const timeZone = current.timeZone ?? 'Europe/Istanbul';
        if (current.notifyPermission === 'denied') continue;
        if (!current.opportunityEnabled) continue;
        if (!radarMatchesBranch(item.branch, user.branch)) continue;
        if (item.department !== user.declaredRole) continue;
        if (isDeadlinePassed(item.deadlineAt, now())) continue;
        if (isRadarQuietHour(now(), timeZone, current.quietHours === true)) continue;
        const dayCountKey = `${user.id}:opportunity:${radarDayKey(now(), timeZone)}`;
        const sentToday = dailyCounts.get(dayCountKey) ?? 0;
        if (sentToday >= RADAR_DAILY_NOTIFY_LIMIT) continue;
        const seen = notifiedSet(user.id, 'opportunity');
        const dedupeKey = radarNotifyDedupeKey('opportunity', item.id, 'new');
        if (seen.has(dedupeKey)) continue;
        seen.add(dedupeKey);
        dailyCounts.set(dayCountKey, sentToday + 1);
        const record: RadarMockNotification = {
          schema_version: RADAR_SCHEMA_VERSION,
          id: `${user.id}:${dedupeKey}`,
          itemId: item.id,
          channel: 'opportunity',
          purpose: 'new',
          category: 'opportunity',
          route: 'opportunities',
          title: item.title,
          mock: true,
          createdAt: now(),
        };
        inbox.set(user.id, [...(inbox.get(user.id) ?? []), record]);
        delivered.push(user.id);
      }
      return { schema_version: RADAR_SCHEMA_VERSION, deliveredCount: delivered.length, mock: true as const };
    },

    addCalendar(accessToken: string | undefined, opportunityId: string, body: unknown) {
      const user = requireUser(accessToken);
      const parsed = radarCalendarSchema.parse(body);
      const item = catalog.find((entry) => entry.id === opportunityId && entry.channel === 'opportunity');
      if (!item) throw new RadarError('Fırsat bulunamadı', 404);
      if (isDeadlinePassed(item.deadlineAt, now())) {
        throw new RadarError(RADAR_DEADLINE_PASSED, 422);
      }
      const current = userPrefs(user.id);
      if (current.calendarPermission === 'denied') {
        return {
          schema_version: RADAR_SCHEMA_VERSION,
          added: false,
          reason: 'permission_denied',
          ics: null,
        };
      }
      const added = calendarAdds.get(user.id) ?? new Set<string>();
      added.add(item.id);
      calendarAdds.set(user.id, added);
      const stamp = (item.deadlineAt ?? item.publishedAt).replace(/[-:]/g, '').replace('.000', '');
      const ics = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//MEDSIGHT//Radar//TR',
        'BEGIN:VEVENT',
        `UID:${item.id}@medsight.local`,
        `DTSTAMP:${stamp}`,
        `DTSTART:${stamp}`,
        `SUMMARY:${item.title}`,
        `DESCRIPTION:${item.sourceName}`,
        `URL:${item.sourceUrl}`,
        'END:VEVENT',
        'END:VCALENDAR',
      ].join('\r\n');
      return {
        schema_version: RADAR_SCHEMA_VERSION,
        added: true,
        timeZone: parsed.timeZone,
        ics,
      };
    },

    deleteByOwner(userId: string) {
      prefs.delete(userId);
      notifiedNews.delete(userId);
      notifiedOpportunity.delete(userId);
      inbox.delete(userId);
      calendarAdds.delete(userId);
      for (const key of dailyCounts.keys()) {
        if (key.startsWith(`${userId}:`)) dailyCounts.delete(key);
      }
    },
  };
}

export type RadarService = ReturnType<typeof createRadarService>;
