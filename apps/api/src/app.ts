import cookie from '@fastify/cookie';
import Fastify, { type FastifyInstance } from 'fastify';
import {
  billingConfigFromValues,
  checkHealth,
  CLIENT_OUTDATED_MESSAGE,
  CLIENT_VERSION_HEADER,
  isClientVersionSupported,
  parseVersionedRecord,
  RecordRejectedError,
  suggestedProPriceUsd,
  type BillingConfig,
  type HealthDeps,
} from '@medsight/shared';
import { createMemoryStore } from './identity/memory-store.ts';
import { registerAuthRoutes } from './identity/routes.ts';
import { AuthError, createIdentityService, type IdentityService } from './identity/service.ts';
import { createMockSmsAdapter } from './identity/sms.ts';
import { createMemoryAuditLog, type AuditLog } from './privacy/audit.ts';
import { createCostService, type CostService } from './privacy/cost-service.ts';
import { createMockFaceAdapter, type FaceAdapter } from './privacy/faces.ts';
import { createMockOcrAdapter, type OcrAdapter } from './privacy/ocr.ts';
import { createPublishGate, pseudonymFor } from './privacy/publish-gate.ts';
import { createRateLimiter } from './privacy/rate-limit.ts';
import { registerPrivacyRoutes } from './privacy/routes.ts';
import { createUploadStore } from './privacy/uploads.ts';
import { createNotesMemoryStore } from './notes/memory-store.ts';
import { registerNotesRoutes } from './notes/routes.ts';
import { createNotesService, type NotesService } from './notes/service.ts';
import { createMockLlmAdapter, type LlmAdapter } from './sigi/llm.ts';
import { registerSigiRoutes } from './sigi/routes.ts';
import { createSigiService, type SigiService } from './sigi/service.ts';
import { registerBranchRoutes } from './branches/routes.ts';
import { createBranchService, type BranchService } from './branches/service.ts';
import { registerStudyRoutes } from './study/routes.ts';
import { createStudyService, type StudyService } from './study/service.ts';
import { registerAnatomyRoutes } from './anatomy/routes.ts';
import { createAnatomyService, type AnatomyService } from './anatomy/service.ts';
import { registerReliefRoutes } from './relief/routes.ts';
import { createReliefService, type ReliefService } from './relief/service.ts';
import { registerFeedRoutes } from './feed/routes.ts';
import { createFeedService, type FeedService } from './feed/service.ts';
import { registerCaseRoutes } from './cases/routes.ts';
import { createCaseService, type CaseService } from './cases/service.ts';
import { registerStaffRoutes } from './staff/routes.ts';
import { createStaffService, type StaffService } from './staff/service.ts';
import { registerRadarRoutes } from './radar/routes.ts';
import { createRadarService, type RadarService } from './radar/service.ts';
import { registerMarketRoutes } from './market/routes.ts';
import { createMarketService, type MarketService } from './market/service.ts';
import { createMockIapAdapter } from './billing/iap.ts';
import { registerBillingRoutes } from './billing/routes.ts';
import { createBillingService, type BillingService } from './billing/service.ts';
import { registerLegalRoutes } from './legal/routes.ts';
import { createLegalService, type LegalService } from './legal/service.ts';
import { registerScholarshipRoutes } from './scholarships/routes.ts';
import { createScholarshipService, type ScholarshipService } from './scholarships/service.ts';
import { registerOpportunityScanRoutes } from './opportunity-scan/routes.ts';
import { createOpportunityScanService, type OpportunityScanService } from './opportunity-scan/service.ts';
import type { OpportunityScanStore } from './opportunity-scan/store.ts';
import { registerDmRoutes } from './dm/routes.ts';
import { createDmService, type DmService } from './dm/service.ts';
import type { DmStore } from './dm/store.ts';

export type AppDeps = HealthDeps & {
  identity?: IdentityService;
  authSecret?: string;
  ocr?: OcrAdapter;
  faces?: FaceAdapter;
  cost?: CostService;
  audit?: AuditLog;
  notes?: NotesService;
  branches?: BranchService;
  sigi?: SigiService;
  study?: StudyService;
  anatomy?: AnatomyService;
  relief?: ReliefService;
  feed?: FeedService;
  cases?: CaseService;
  staff?: StaffService;
  radar?: RadarService;
  market?: MarketService;
  marketplacePhotosEnabled?: boolean;
  billing?: BillingService;
  billingConfig?: BillingConfig;
  legal?: LegalService;
  scholarships?: ScholarshipService;
  opportunityScan?: OpportunityScanService;
  opportunityScanStore?: OpportunityScanStore;
  dm?: DmService;
  dmStore?: DmStore;
  messagesMediaEnabled?: boolean;
  opportunityScanPerDay?: 1 | 2 | 24;
  opportunityScanDailyCapUsd?: number;
  opportunityScanMonthlyCapUsd?: number;
  appEnv?: 'development' | 'production';
  seedDemo?: boolean;
  llm?: LlmAdapter;
  paidFeaturesEnabled?: boolean;
  capUsd?: number;
  sigiDailyLimit?: number | undefined;
  sigiAdminPoolUpload?: boolean | undefined;
  now?: () => number;
};

export async function buildApp(deps: AppDeps): Promise<FastifyInstance> {
  const app = Fastify({ logger: false, bodyLimit: 12_000_000 });
  app.addHook('onRequest', async (request, reply) => {
    if (request.url.startsWith('/health')) {
      return;
    }
    const header = request.headers[CLIENT_VERSION_HEADER];
    if (typeof header === 'string' && header.length > 0 && !isClientVersionSupported(header)) {
      return reply.code(426).send({ error: CLIENT_OUTDATED_MESSAGE });
    }
  });
  if (deps.authSecret) {
    await app.register(cookie, { secret: deps.authSecret });
  } else {
    await app.register(cookie);
  }

  const billingConfig = deps.billingConfig ?? billingConfigFromValues({});
  const appEnv = deps.appEnv ?? 'development';
  const cost =
    deps.cost ??
    createCostService({
      appEnv,
      paidFeaturesEnabled: deps.paidFeaturesEnabled ?? false,
      capUsd: deps.capUsd ?? 5,
      quota: billingConfig.quota,
      ...(deps.now ? { now: deps.now } : {}),
    });
  const sms = createMockSmsAdapter();
  const notesStore = createNotesMemoryStore();
  let branchCatalog = deps.branches;
  const purgePersonal: { run?: (userId: string) => void | Promise<void> } = {};
  const audit = deps.audit ?? createMemoryAuditLog();
  let academicApprovedOf: (userId: string) => boolean = () => false;
  const identity =
    deps.identity ??
    createIdentityService(createMemoryStore(), sms, Date.now, {
      beforeSms: async (phone) => {
        await cost.runPaidCall({
          userId: `sms:${phone}`,
          actorPseudonym: phone.slice(-4),
          kind: 'sms',
          amountUsd: 0,
          allowWhenPaidDisabled: true,
          execute: async () => undefined,
        });
      },
      onAnonymized: async (userId) => {
        notesStore.deleteByOwner(userId);
        await purgePersonal.run?.(userId);
      },
      isActiveBranch: (id) => (branchCatalog ? branchCatalog.isActive(id) : true),
      isAcademicApproved: (userId) => academicApprovedOf(userId),
      onTotpFailure: (event) => {
        audit.append({
          actorPseudonym: event.actorPseudonym,
          action: 'totp_enable',
          detail: `reason=${event.reason}`,
        });
      },
    });
  const branches = deps.branches ?? createBranchService(identity);
  branchCatalog = branches;
  await registerAuthRoutes(app, identity, (userId) => academicApprovedOf(userId));
  await registerBranchRoutes(app, branches);
  const notes = deps.notes ?? createNotesService(notesStore, identity);
  await registerNotesRoutes(app, notes);
  const sigi =
    deps.sigi ??
    createSigiService({
      identity,
      cost,
      llm: deps.llm ?? createMockLlmAdapter(),
      dailyLimit: deps.sigiDailyLimit,
      adminPoolUpload: deps.sigiAdminPoolUpload,
      audit,
    });
  purgePersonal.run = (userId) => {
    sigi.deletePersonalByOwner(userId);
  };
  const originalAnonymize = identity.anonymizeDueAccounts.bind(identity);
  identity.anonymizeDueAccounts = async () => {
    const before = identity.store.listUsers().map((user) => ({ id: user.id, status: user.status }));
    await originalAnonymize();
    for (const item of before) {
      if (item.status === 'anonymized') continue;
      const current = identity.store.getUserById(item.id);
      if (current?.status === 'anonymized') {
        notesStore.deleteByOwner(item.id);
        await purgePersonal.run?.(item.id);
      }
    }
  };
  await registerSigiRoutes(app, sigi);
  const study = deps.study ?? createStudyService({ identity, cost });
  const previousPurge = purgePersonal.run;
  purgePersonal.run = (userId) => {
    previousPurge?.(userId);
    study.deleteByOwner(userId);
  };
  await registerStudyRoutes(app, study);
  const anatomy = deps.anatomy ?? createAnatomyService(identity);
  const purgeStudy = purgePersonal.run;
  purgePersonal.run = (userId) => {
    purgeStudy?.(userId);
    anatomy.deleteByOwner(userId);
  };
  await registerAnatomyRoutes(app, anatomy);
  const relief =
    deps.relief ??
    createReliefService({
      identity,
      cost,
      ocr: deps.ocr ?? createMockOcrAdapter(),
      faces: deps.faces ?? createMockFaceAdapter(),
    });
  const purgeAnatomy = purgePersonal.run;
  purgePersonal.run = (userId) => {
    purgeAnatomy?.(userId);
    relief.deleteByOwner(userId);
  };
  await registerReliefRoutes(app, relief);

  app.get('/admin/cost', async (request, reply) => {
    try {
      const header = request.headers.authorization;
      const token = header?.startsWith('Bearer ') ? header.slice(7) : request.cookies?.medsight_access;
      const { user } = identity.requireUser(token);
      if (user.role !== 'admin' || !user.totpEnabled) {
        throw new AuthError('Bu işlem yönetici hesabına özeldir', 403);
      }
      audit.append({
        actorPseudonym: pseudonymFor(user.id),
        action: 'admin.cost_dashboard',
        detail: 'view',
      });
      return {
        schema_version: 1,
        spentTodayUsd: cost.spentTodayUsd(),
        spentMonthUsd: cost.spentUsd(),
        capUsd: deps.capUsd ?? 5,
        killSwitch: !cost.paidFeaturesOpen(),
        paidFeaturesOpen: cost.paidFeaturesOpen(),
        alerts: cost.alerts(),
        activeUsers: identity.store.listUsers().filter((item) => item.status === 'active').length,
        monthlyCostPerActiveUserUsd: (() => {
          const active = identity.store.listUsers().filter((item) => item.status === 'active').length;
          return active === 0 ? 0 : cost.spentUsd() / active;
        })(),
        suggestedPriceUsd: suggestedProPriceUsd({
          monthlyCostUsd: cost.spentUsd(),
          activeUsers: identity.store.listUsers().filter((item) => item.status === 'active').length,
          storeCommissionRate: billingConfig.storeCommissionRate,
          marginRate: billingConfig.marginRate,
        }),
        storeCommissionRate: billingConfig.storeCommissionRate,
        marginRate: billingConfig.marginRate,
      };
    } catch (error) {
      if (error instanceof AuthError) {
        return reply.code(error.status).send({ error: error.message });
      }
      throw error;
    }
  });

  const uploads = createUploadStore();
  const ocr = deps.ocr ?? createMockOcrAdapter();
  const faces = deps.faces ?? createMockFaceAdapter();
  const gate = createPublishGate({
    uploads,
    ocr,
    faces,
    audit,
    cost,
  });
  await registerPrivacyRoutes(app, {
    identity,
    uploads,
    gate,
    limiter: createRateLimiter(),
    cost,
    audit,
  });
  const feed =
    deps.feed ??
    createFeedService({
      identity,
      uploads,
      ocr,
      faces,
      cost,
      audit,
      seedDemo: deps.seedDemo ?? appEnv === 'development',
    });
  academicApprovedOf = (userId) => feed.isAcademicApproved(userId);
  const purgeRelief = purgePersonal.run;
  purgePersonal.run = (userId) => {
    purgeRelief?.(userId);
    feed.deleteByOwner(userId);
  };
  await registerFeedRoutes(app, feed);
  const cases =
    deps.cases ??
    createCaseService({
      identity,
      audit,
      listPoolChunks: () => sigi.chunks(),
      listNotes: (token) => notes.list(token).map((item) => ({ title: item.title })),
      listCards: (token) => study.listCards(token).cards.map((item) => ({ prompt: item.prompt })),
    });
  const purgeFeed = purgePersonal.run;
  purgePersonal.run = (userId) => {
    purgeFeed?.(userId);
    cases.deleteByOwner(userId);
  };
  await registerCaseRoutes(app, cases);
  const staff = deps.staff ?? createStaffService({ identity });
  const purgeCases = purgePersonal.run;
  purgePersonal.run = (userId) => {
    purgeCases?.(userId);
    staff.deleteByOwner(userId);
  };
  await registerStaffRoutes(app, staff);
  const radar = deps.radar ?? createRadarService({ identity });
  const purgeStaff = purgePersonal.run;
  purgePersonal.run = (userId) => {
    purgeStaff?.(userId);
    radar.deleteByOwner(userId);
  };
  await registerRadarRoutes(app, radar);
  const scholarships = deps.scholarships ?? createScholarshipService({ identity });
  await registerScholarshipRoutes(app, scholarships);
  const opportunityScan =
    deps.opportunityScan ??
    createOpportunityScanService({
      identity,
      cost,
      audit,
      capUsd: deps.capUsd ?? 5,
      onApproved: (item) => {
        radar.notifyScanOpportunity({
          id: item.id,
          title: item.title,
          branch: item.branch,
          department: item.department,
          deadlineAt: item.deadlineAt,
        });
      },
      ...(deps.opportunityScanStore ? { store: deps.opportunityScanStore } : {}),
      ...(deps.now ? { now: deps.now } : {}),
      ...(deps.opportunityScanPerDay ? { scansPerDay: deps.opportunityScanPerDay } : {}),
      ...(deps.opportunityScanDailyCapUsd ? { dailyCapUsd: deps.opportunityScanDailyCapUsd } : {}),
      ...(deps.opportunityScanMonthlyCapUsd ? { monthlyCapUsd: deps.opportunityScanMonthlyCapUsd } : {}),
    });
  await registerOpportunityScanRoutes(app, opportunityScan);
  const market =
    deps.market ??
    createMarketService({
      identity,
      audit,
      uploads,
      ocr,
      faces,
      cost,
      photosEnabled: deps.marketplacePhotosEnabled === true,
    });
  const purgeRadar = purgePersonal.run;
  purgePersonal.run = (userId) => {
    purgeRadar?.(userId);
    market.deleteByOwner(userId);
  };
  await registerMarketRoutes(app, market);
  const billing =
    deps.billing ??
    createBillingService({
      identity,
      cost,
      audit,
      iap: createMockIapAdapter(),
      config: billingConfig,
      ...(deps.now ? { now: deps.now } : {}),
    });
  const purgeMarket = purgePersonal.run;
  purgePersonal.run = (userId) => {
    purgeMarket?.(userId);
    billing.deleteByOwner(userId);
  };
  await registerBillingRoutes(app, billing);
  const legal = deps.legal ?? createLegalService(identity);
  const purgeBilling = purgePersonal.run;
  purgePersonal.run = (userId) => {
    purgeBilling?.(userId);
    legal.deleteByOwner(userId);
  };
  await registerLegalRoutes(app, legal);
  const dm =
    deps.dm ??
    createDmService({
      identity,
      feed,
      audit,
      encryptionSecret: deps.authSecret ?? 'dev-only-dm-key-not-for-prod',
      mediaEnabled: deps.messagesMediaEnabled === true,
      uploads,
      ocr,
      faces,
      cost,
      ...(deps.dmStore ? { store: deps.dmStore } : {}),
      ...(deps.now ? { now: deps.now } : {}),
    });
  const purgeLegal = purgePersonal.run;
  purgePersonal.run = async (userId) => {
    await purgeLegal?.(userId);
    await dm.deleteByOwner(userId);
  };
  identity.addAnonymizeListener(async (userId) => {
    await dm.deleteByOwner(userId);
  });
  await registerDmRoutes(app, dm);

  app.get('/health', async (_request, reply) => {
    const result = await checkHealth(deps);
    return reply.code(result.httpStatus).send(result.body);
  });

  app.post('/records/:kind', async (request, reply) => {
    try {
      const params = request.params as { kind: string };
      const record = parseVersionedRecord(params.kind, request.body);
      return reply.code(201).send(record);
    } catch (error) {
      if (error instanceof RecordRejectedError) {
        return reply.code(400).send({
          error: error.message,
          issues: error.issues,
        });
      }
      throw error;
    }
  });

  return app;
}
