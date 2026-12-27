import {
  OPPORTUNITY_SCAN_DAILY_CAP_USD,
  OPPORTUNITY_SCAN_DEFAULT_PER_DAY,
  OPPORTUNITY_SCAN_MONTHLY_CAP_USD,
  OPPORTUNITY_SCAN_QUERY_USD,
  OPPORTUNITY_SCAN_SCHEMA_VERSION,
  buildOpportunityScanQueries,
  mergeOpportunityHits,
  opportunityScanListQuerySchema,
  opportunityScanReviewSchema,
  opportunityScanSettingsSchema,
  paginateRadar,
  shouldRunOpportunityScan,
  userVisibleScanItems,
  type OpportunityScanCandidate,
  type OpportunityScanFrequency,
  type OpportunityScanStopReason,
  type OpportunitySearchHit,
} from '@medsight/shared';
import type { IdentityService } from '../identity/service.ts';
import { AuthError } from '../identity/service.ts';
import type { UserRecord } from '../identity/types.ts';
import type { AuditLog } from '../privacy/audit.ts';
import { PaidCallError, type CostService } from '../privacy/cost-service.ts';
import {
  createDefaultOpportunitySearchAdapters,
  searchOpportunityProviders,
  type OpportunitySearchAdapter,
} from './search.ts';

export class OpportunityScanError extends Error {
  readonly status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = 'OpportunityScanError';
    this.status = status;
  }
}

export type OpportunityScanStopRecord = {
  at: number;
  reason: OpportunityScanStopReason;
  detail: string;
};

function dayKey(at: number): string {
  return new Date(at).toISOString().slice(0, 10);
}

function monthKey(at: number): string {
  return new Date(at).toISOString().slice(0, 7);
}

export function createOpportunityScanService(deps: {
  identity: IdentityService;
  cost: CostService;
  audit: AuditLog;
  adapters?: OpportunitySearchAdapter[];
  now?: () => number;
  capUsd?: number;
  scansPerDay?: OpportunityScanFrequency;
  dailyCapUsd?: number;
  monthlyCapUsd?: number;
  queryUsd?: number;
}) {
  const now = deps.now ?? Date.now;
  const adapters = deps.adapters ?? createDefaultOpportunitySearchAdapters();
  const queryUsd = deps.queryUsd ?? OPPORTUNITY_SCAN_QUERY_USD;
  let settings = {
    schema_version: OPPORTUNITY_SCAN_SCHEMA_VERSION,
    scansPerDay: deps.scansPerDay ?? OPPORTUNITY_SCAN_DEFAULT_PER_DAY,
    dailyCapUsd: deps.dailyCapUsd ?? OPPORTUNITY_SCAN_DAILY_CAP_USD,
    monthlyCapUsd: deps.monthlyCapUsd ?? OPPORTUNITY_SCAN_MONTHLY_CAP_USD,
  };
  const candidates = new Map<string, OpportunityScanCandidate>();
  const hashes = new Map<string, string>();
  const stops: OpportunityScanStopRecord[] = [];
  let lastScanAt: number | null = null;
  let spentToday = 0;
  let spentMonth = 0;
  let todayKey = dayKey(now());
  let monthKeyValue = monthKey(now());

  function requireUser(accessToken: string | undefined): UserRecord {
    return deps.identity.requireUser(accessToken).user;
  }

  function requireAdmin(accessToken: string | undefined): UserRecord {
    const user = requireUser(accessToken);
    if (user.role !== 'admin') {
      throw new AuthError('Bu işlem yönetici hesabına özeldir', 403);
    }
    if (!user.totpEnabled) {
      throw new AuthError('Admin için 2FA zorunlu', 403);
    }
    return user;
  }

  function refreshSpendWindows() {
    const at = now();
    const nextDay = dayKey(at);
    const nextMonth = monthKey(at);
    if (nextDay !== todayKey) {
      todayKey = nextDay;
      spentToday = 0;
    }
    if (nextMonth !== monthKeyValue) {
      monthKeyValue = nextMonth;
      spentMonth = 0;
    }
  }

  function recordStop(reason: OpportunityScanStopReason, detail: string) {
    stops.push({ at: now(), reason, detail });
  }

  function capStop(): OpportunityScanStopReason | null {
    refreshSpendWindows();
    const globalCap = deps.capUsd ?? 5;
    if (deps.cost.spentUsd() >= globalCap) return 'global_cap';
    if (spentToday >= settings.dailyCapUsd) return 'daily_cap';
    if (spentMonth >= settings.monthlyCapUsd) return 'monthly_cap';
    return null;
  }

  async function chargeQuery(): Promise<boolean> {
    refreshSpendWindows();
    if (spentToday + queryUsd > settings.dailyCapUsd) {
      recordStop('daily_cap', 'Günlük tarama tavanı aşıldı');
      return false;
    }
    if (spentMonth + queryUsd > settings.monthlyCapUsd) {
      recordStop('monthly_cap', 'Aylık tarama tavanı aşıldı');
      return false;
    }
    const globalCap = deps.capUsd ?? 5;
    if (deps.cost.spentUsd() + queryUsd > globalCap) {
      recordStop('global_cap', 'Küresel maliyet tavanı aşıldı');
      return false;
    }
    await deps.cost.runPaidCall({
      userId: 'opportunity-scan',
      actorPseudonym: 'scan',
      kind: 'web_search',
      amountUsd: queryUsd,
      allowWhenPaidDisabled: true,
      execute: async () => undefined,
    });
    spentToday += queryUsd;
    spentMonth += queryUsd;
    return true;
  }

  function ingest(hits: OpportunitySearchHit[]) {
    const merged = mergeOpportunityHits(hits, now());
    let changed = 0;
    for (const item of merged) {
      const previous = candidates.get(item.fingerprint);
      if (previous && previous.contentHash === item.contentHash && previous.status !== 'candidate') {
        continue;
      }
      const keptStatus = previous?.status === 'approved' || previous?.status === 'rejected' ? previous.status : item.status;
      candidates.set(item.fingerprint, { ...item, id: previous?.id ?? item.id, status: keptStatus });
      hashes.set(item.fingerprint, item.contentHash);
      changed += 1;
    }
    return changed;
  }

  return {
    listPublished(accessToken: string | undefined, query: unknown) {
      requireUser(accessToken);
      const parsed = opportunityScanListQuerySchema.parse(query ?? {});
      const items = userVisibleScanItems([...candidates.values()]);
      const page = paginateRadar(items, parsed.cursor);
      return {
        schema_version: OPPORTUNITY_SCAN_SCHEMA_VERSION,
        items: page.items,
        nextCursor: page.nextCursor,
      };
    },

    listCandidates(accessToken: string | undefined) {
      requireAdmin(accessToken);
      return {
        schema_version: OPPORTUNITY_SCAN_SCHEMA_VERSION,
        items: [...candidates.values()].filter((item) => item.status !== 'approved' && item.status !== 'rejected'),
      };
    },

    status(accessToken: string | undefined) {
      requireAdmin(accessToken);
      return {
        schema_version: OPPORTUNITY_SCAN_SCHEMA_VERSION,
        settings,
        lastScanAt,
        spentTodayUsd: spentToday,
        spentMonthUsd: spentMonth,
        lastStop: stops[stops.length - 1] ?? null,
        stops: [...stops],
        candidateCount: candidates.size,
      };
    },

    saveSettings(accessToken: string | undefined, body: unknown) {
      const admin = requireAdmin(accessToken);
      const parsed = opportunityScanSettingsSchema.parse(body);
      settings = parsed;
      deps.audit.append({
        actorPseudonym: admin.id.slice(-6),
        action: 'opportunity_scan_settings',
        detail: `scansPerDay=${parsed.scansPerDay}`,
      });
      return settings;
    },

    review(accessToken: string | undefined, id: string, body: unknown) {
      const admin = requireAdmin(accessToken);
      const parsed = opportunityScanReviewSchema.parse(body);
      const current = [...candidates.values()].find((item) => item.id === id);
      if (!current) throw new OpportunityScanError('Aday bulunamadı', 404);
      if (parsed.decision === 'approve') {
        if (current.status === 'blocked') {
          throw new OpportunityScanError('Para isteyen veya şüpheli kayıt yayınlanamaz', 422);
        }
        if (current.sponsored && !current.labeledSponsored) {
          throw new OpportunityScanError('Sponsorlu içerik etiketsiz yayınlanamaz', 422);
        }
        const next = { ...current, status: 'approved' as const };
        candidates.set(current.fingerprint, next);
        deps.audit.append({
          actorPseudonym: admin.id.slice(-6),
          action: 'opportunity_scan_approve',
          detail: current.id,
        });
        return next;
      }
      const next = { ...current, status: 'rejected' as const };
      candidates.set(current.fingerprint, next);
      deps.audit.append({
        actorPseudonym: admin.id.slice(-6),
        action: 'opportunity_scan_reject',
        detail: current.id,
      });
      return next;
    },

    async runScan(input?: { force?: boolean; branch?: string; department?: string }) {
      const blocked = capStop();
      if (blocked) {
        recordStop(blocked, 'Maliyet tavanı nedeniyle tarama durdu');
        return {
          schema_version: OPPORTUNITY_SCAN_SCHEMA_VERSION,
          ran: false,
          reason: blocked,
          changed: 0,
        };
      }
      if (
        !input?.force &&
        !shouldRunOpportunityScan({
          nowMs: now(),
          lastScanAt,
          scansPerDay: settings.scansPerDay,
        })
      ) {
        recordStop('frequency', 'Tarama sıklığı henüz dolmadı');
        return {
          schema_version: OPPORTUNITY_SCAN_SCHEMA_VERSION,
          ran: false,
          reason: 'frequency' as const,
          changed: 0,
        };
      }

      const queries = buildOpportunityScanQueries({
        branch: input?.branch ?? 'nursing',
        department: input?.department ?? 'student',
      });
      let changed = 0;
      try {
        const collected: OpportunitySearchHit[] = [];
        for (const query of queries) {
          collected.push(...(await searchOpportunityProviders(adapters, query)));
        }
        const merged = mergeOpportunityHits(collected, now());
        const fresh = merged.filter((item) => hashes.get(item.fingerprint) !== item.contentHash);
        if (fresh.length > 0) {
          const charged = await chargeQuery();
          if (!charged) {
            return {
              schema_version: OPPORTUNITY_SCAN_SCHEMA_VERSION,
              ran: false,
              reason: stops[stops.length - 1]?.reason ?? 'daily_cap',
              changed: 0,
            };
          }
        }
        changed = ingest(collected);
      } catch (error) {
        if (error instanceof PaidCallError) {
          recordStop('global_cap', 'Küresel maliyet tavanı aşıldı');
          return {
            schema_version: OPPORTUNITY_SCAN_SCHEMA_VERSION,
            ran: false,
            reason: 'global_cap' as const,
            changed,
          };
        }
        recordStop('provider_error', 'Arama sağlayıcısı yanıt vermedi');
        return {
          schema_version: OPPORTUNITY_SCAN_SCHEMA_VERSION,
          ran: false,
          reason: 'provider_error' as const,
          changed,
        };
      }
      lastScanAt = now();
      return {
        schema_version: OPPORTUNITY_SCAN_SCHEMA_VERSION,
        ran: true,
        reason: null,
        changed,
        candidateCount: candidates.size,
      };
    },

    async runAdminScan(accessToken: string | undefined) {
      requireAdmin(accessToken);
      return this.runScan({ force: true });
    },
  };
}

export type OpportunityScanService = ReturnType<typeof createOpportunityScanService>;
