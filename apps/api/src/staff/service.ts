import {
  STAFF_COLLEAGUE_BLOCKED,
  STAFF_GUIDE_EXPIRED,
  STAFF_HANDOVER_BLOCKED,
  STAFF_SCHEMA_VERSION,
  isGuideExpired,
  resolvePronunciation,
  scanColleagueText,
  scanHandoverIdentity,
  seedStaffAgenda,
  seedStaffCulture,
  seedStaffGuides,
  staffColleagueCreateSchema,
  staffHandoverCreateSchema,
  staffHandoverToggleSchema,
  staffPronounceSchema,
  staffRegions,
  type StaffAgendaItem,
  type StaffCultureEntry,
  type StaffGuide,
  type StaffRegion,
} from '@medsight/shared';
import { randomUUID } from 'node:crypto';
import type { IdentityService } from '../identity/service.ts';
import type { UserRecord } from '../identity/types.ts';

export class StaffError extends Error {
  readonly status: number;
  readonly categories: string[];

  constructor(message: string, status = 400, categories: string[] = []) {
    super(message);
    this.name = 'StaffError';
    this.status = status;
    this.categories = categories;
  }
}

type HandoverItem = {
  id: string;
  ownerId: string;
  task: string;
  done: boolean;
  createdAt: number;
};

type ColleaguePost = {
  id: string;
  ownerId: string;
  kind: 'soru' | 'gorus';
  text: string;
  createdAt: number;
};

export function createStaffService(deps: { identity: IdentityService; now?: () => number }) {
  const now = deps.now ?? Date.now;
  const handover = new Map<string, HandoverItem>();
  const colleagues: ColleaguePost[] = [];
  const follows = new Map<string, Set<string>>();

  function requireUser(accessToken: string | undefined): UserRecord {
    return deps.identity.requireUser(accessToken).user;
  }

  function guideView(guide: StaffGuide) {
    const expired = isGuideExpired(guide.expiresAt, now());
    return {
      ...guide,
      expired,
      warning: expired ? STAFF_GUIDE_EXPIRED : null,
    };
  }

  return {
    listGuides(accessToken: string | undefined, query?: string) {
      requireUser(accessToken);
      const needle = (query ?? '').trim().toLocaleLowerCase('tr');
      const items = seedStaffGuides
        .filter((guide) => {
          if (!needle) return true;
          return `${guide.title} ${guide.institution} ${guide.version}`.toLocaleLowerCase('tr').includes(needle);
        })
        .map(guideView);
      return { schema_version: STAFF_SCHEMA_VERSION, items };
    },

    getGuide(accessToken: string | undefined, id: string) {
      requireUser(accessToken);
      const guide = seedStaffGuides.find((item) => item.id === id);
      if (!guide) throw new StaffError('Rehber bulunamadı', 404);
      return guideView(guide);
    },

    listHandover(accessToken: string | undefined) {
      const user = requireUser(accessToken);
      const items = [...handover.values()]
        .filter((item) => item.ownerId === user.id)
        .sort((a, b) => a.createdAt - b.createdAt)
        .map((item) => ({ id: item.id, task: item.task, done: item.done }));
      return { schema_version: STAFF_SCHEMA_VERSION, items };
    },

    addHandover(accessToken: string | undefined, input: unknown) {
      const user = requireUser(accessToken);
      const parsed = staffHandoverCreateSchema.parse(input);
      const scan = scanHandoverIdentity(parsed.task);
      if (scan.blocked) {
        throw new StaffError(STAFF_HANDOVER_BLOCKED, 422, scan.categories);
      }
      const item: HandoverItem = {
        id: randomUUID(),
        ownerId: user.id,
        task: parsed.task,
        done: false,
        createdAt: now(),
      };
      handover.set(item.id, item);
      return { id: item.id, task: item.task, done: item.done };
    },

    toggleHandover(accessToken: string | undefined, id: string, input: unknown) {
      const user = requireUser(accessToken);
      const parsed = staffHandoverToggleSchema.parse(input);
      const item = handover.get(id);
      if (!item || item.ownerId !== user.id) {
        throw new StaffError('Devir maddesi bulunamadı', 404);
      }
      item.done = parsed.done;
      return { id: item.id, task: item.task, done: item.done };
    },

    listColleagues(accessToken: string | undefined) {
      requireUser(accessToken);
      return {
        schema_version: STAFF_SCHEMA_VERSION,
        items: colleagues.map((item) => ({
          id: item.id,
          kind: item.kind,
          text: item.text,
          createdAt: item.createdAt,
        })),
      };
    },

    addColleague(accessToken: string | undefined, input: unknown) {
      const user = requireUser(accessToken);
      const parsed = staffColleagueCreateSchema.parse(input);
      const scan = scanColleagueText(parsed.text);
      if (scan.blocked) {
        throw new StaffError(STAFF_COLLEAGUE_BLOCKED, 422, scan.categories);
      }
      const item: ColleaguePost = {
        id: randomUUID(),
        ownerId: user.id,
        kind: parsed.kind,
        text: parsed.text,
        createdAt: now(),
      };
      colleagues.push(item);
      return { id: item.id, kind: item.kind, text: item.text, createdAt: item.createdAt };
    },

    listAgenda(accessToken: string | undefined) {
      const user = requireUser(accessToken);
      const followed = follows.get(user.id) ?? new Set<string>();
      return {
        schema_version: STAFF_SCHEMA_VERSION,
        items: seedStaffAgenda.map((item: StaffAgendaItem) => ({
          ...item,
          following: followed.has(item.id),
        })),
      };
    },

    followAgenda(accessToken: string | undefined, id: string, follow: boolean) {
      const user = requireUser(accessToken);
      if (!seedStaffAgenda.some((item) => item.id === id)) {
        throw new StaffError('Gündem maddesi bulunamadı', 404);
      }
      const set = follows.get(user.id) ?? new Set<string>();
      if (follow) set.add(id);
      else set.delete(id);
      follows.set(user.id, set);
      return { id, following: follow };
    },

    listCulture(accessToken: string | undefined, region?: string) {
      requireUser(accessToken);
      const selected = staffRegions.includes(region as StaffRegion) ? (region as StaffRegion) : undefined;
      const items = seedStaffCulture.filter((item: StaffCultureEntry) => !selected || item.region === selected);
      return { schema_version: STAFF_SCHEMA_VERSION, items };
    },

    pronounce(accessToken: string | undefined, input: unknown, engineAvailable = true) {
      requireUser(accessToken);
      const parsed = staffPronounceSchema.parse(input);
      const plan = resolvePronunciation({
        lang: parsed.lang,
        speechAllowed: parsed.speechAllowed,
        engineAvailable,
      });
      return {
        schema_version: STAFF_SCHEMA_VERSION,
        text: parsed.text,
        lang: parsed.lang,
        mode: plan.mode,
        reason: plan.reason,
      };
    },

    deleteByOwner(userId: string) {
      for (const [id, item] of handover) {
        if (item.ownerId === userId) handover.delete(id);
      }
      for (let index = colleagues.length - 1; index >= 0; index -= 1) {
        if (colleagues[index]?.ownerId === userId) colleagues.splice(index, 1);
      }
      follows.delete(userId);
    },
  };
}

export type StaffService = ReturnType<typeof createStaffService>;
