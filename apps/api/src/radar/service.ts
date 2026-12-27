import {
  RADAR_DEADLINE_PASSED,
  RADAR_NOTIFY_DUPLICATE,
  RADAR_SCHEMA_VERSION,
  formatRadarDate,
  isDeadlinePassed,
  newsListQuerySchema,
  opportunityListQuerySchema,
  paginateRadar,
  radarCalendarSchema,
  radarNotifySchema,
  radarPrefsSchema,
  scanRadarCatalog,
  shouldNotifyOnce,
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

const defaultPrefs: RadarPrefs = {
  schema_version: RADAR_SCHEMA_VERSION,
  newsEnabled: true,
  opportunityEnabled: true,
  notifyPermission: 'unknown',
  calendarPermission: 'unknown',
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
  const notified = new Map<string, Set<string>>();
  const calendarAdds = new Map<string, Set<string>>();

  function requireUser(accessToken: string | undefined): UserRecord {
    return deps.identity.requireUser(accessToken).user;
  }

  function userPrefs(userId: string): RadarPrefs {
    return prefs.get(userId) ?? defaultPrefs;
  }

  function view(item: RadarPublishedItem, timeZone: string, locale: string) {
    return {
      ...item,
      publishedLabel: formatRadarDate(item.publishedAt, timeZone, locale),
      deadlineLabel: item.deadlineAt ? formatRadarDate(item.deadlineAt, timeZone, locale) : null,
    };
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
      prefs.set(user.id, parsed);
      return parsed;
    },

    notify(accessToken: string | undefined, body: unknown) {
      const user = requireUser(accessToken);
      const parsed = radarNotifySchema.parse(body);
      const item = catalog.find((entry) => entry.id === parsed.itemId);
      if (!item) throw new RadarError('İçerik bulunamadı', 404);
      const current = userPrefs(user.id);
      if (current.notifyPermission === 'denied') {
        return { schema_version: RADAR_SCHEMA_VERSION, delivered: false, reason: 'permission_denied' };
      }
      if (item.channel === 'news' && !current.newsEnabled) {
        return { schema_version: RADAR_SCHEMA_VERSION, delivered: false, reason: 'pref_off' };
      }
      if (item.channel === 'opportunity' && !current.opportunityEnabled) {
        return { schema_version: RADAR_SCHEMA_VERSION, delivered: false, reason: 'pref_off' };
      }
      const seen = notified.get(user.id) ?? new Set<string>();
      if (!shouldNotifyOnce(item.id, seen)) {
        throw new RadarError(RADAR_NOTIFY_DUPLICATE, 409);
      }
      seen.add(item.id);
      notified.set(user.id, seen);
      return { schema_version: RADAR_SCHEMA_VERSION, delivered: true, itemId: item.id };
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
      notified.delete(userId);
      calendarAdds.delete(userId);
    },
  };
}

export type RadarService = ReturnType<typeof createRadarService>;
