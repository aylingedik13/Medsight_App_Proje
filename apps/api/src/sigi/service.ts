import {
  asksClinicalAdvice,
  bulkIngestSchema,
  chunkText,
  citationSchema,
  clipResponse,
  CONTRIBUTION_DAILY_LIMIT,
  CONTRIBUTION_REPEAT_LIMIT_MESSAGE,
  containsUnsourcedClinicalDetail,
  contributionProcessSchema,
  contributionProposeSchema,
  contributionWithdrawSchema,
  decodeUploadText,
  detectEmergency,
  extractContribution,
  faqCacheKey,
  GENERAL_KNOWLEDGE_NOTE,
  groundSourcedText,
  looksCopyrightedMaterial,
  personalFileSchema,
  poolApproveSchema,
  poolFromChatSchema,
  poolFromShareSchema,
  poolIngestSchema,
  BULK_BUDGET_USD,
  BULK_RECORD_COST_USD,
  FIRST_INGEST_LIMIT,
  SAMPLE_EVERY,
  checkTermErrors,
  classifyBulkLicense,
  detectLanguage,
  evalSet,
  matchAllowlist,
  mockEmbed,
  scoreEvalAnswer,
  seedRagChunks,
  SIGI_CLINICAL_BOUNDARY_MESSAGE,
  topicCoverage,
  SIGI_DAILY_LIMIT_FREE,
  SIGI_DAILY_LIMIT_MESSAGE,
  SIGI_EDUCATION_WARNING,
  SIGI_EMERGENCY_NUMBER,
  SIGI_MAX_POOL_CHUNKS,
  SIGI_NO_SOURCE_MESSAGE,
  SIGI_SCHEMA_VERSION,
  sigiAnswerRequestSchema,
  sigiChatRequestSchema,
  sigiQuestionRequestSchema,
  stripHiddenInstructions,
  verifyPoolCandidate,
  type BulkJob,
  type Citation,
  type ContributionStatus,
  type ContributionView,
  type ExtractionResult,
  type IngestResult,
  type KnowledgeCard,
  type PoolOrigin,
  type PoolRecordView,
  type PoolScope,
  type PoolStatus,
  type RagBranch,
  type RagChunk,
  type SigiChatResponse,
  type SigiQuestion,
  type SigiSection,
  type SourceKind,
} from '@medsight/shared';
import { randomUUID } from 'node:crypto';
import type { IdentityService } from '../identity/service.ts';
import { AuthError } from '../identity/service.ts';
import type { AuditLog } from '../privacy/audit.ts';
import type { CostService } from '../privacy/cost-service.ts';
import { PaidCallError } from '../privacy/cost-service.ts';
import { pseudonymFor } from '../privacy/publish-gate.ts';
import {
  findByCitation,
  searchCatalog,
  searchableRecords,
  seedCatalog,
  toCitationForLocale,
  type CatalogRecord,
} from './catalog.ts';
import { harvestNamedSources, mockFetchUrl, mockFirstIngestRecords, type HarvestRecord } from './harvest.ts';
import { createChunkIndex } from './chunks.ts';
import { createMockDoiAdapter, type DoiAdapter } from './doi.ts';
import { refreshReferenceData, runHourlySourceCheck } from './hourly.ts';
import type { LlmAdapter } from './llm.ts';
import { createMockOaiAdapter, harvestOaiRecords, type OaiAdapter } from './oai.ts';

export class SigiError extends Error {
  readonly status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = 'SigiError';
    this.status = status;
  }
}

type CacheEntry = {
  ownerId: string | null;
  personal: boolean;
  response: SigiChatResponse;
};

type StoredQuestion = SigiQuestion & {
  correctIndex: number;
  citation: Citation;
  explanation: string;
};

function dayKey(at: number): string {
  return new Date(at).toISOString().slice(0, 10);
}

function emptyResponse(
  kind: SigiChatResponse['kind'],
  quotaUsed: number,
  quotaLimit: number,
  extra?: Partial<SigiChatResponse>,
): SigiChatResponse {
  return {
    schema_version: SIGI_SCHEMA_VERSION,
    kind,
    sections: extra?.sections ?? [],
    educationWarning: SIGI_EDUCATION_WARNING,
    emergencyNumber: extra?.emergencyNumber,
    simulationStopped: extra?.simulationStopped ?? false,
    quotaUsed,
    quotaLimit,
    cached: false,
  };
}

export function createSigiService(deps: {
  identity: IdentityService;
  cost: CostService;
  llm: LlmAdapter;
  dailyLimit?: number | undefined;
  adminPoolUpload?: boolean | undefined;
  audit?: AuditLog | undefined;
  doi?: DoiAdapter;
  oai?: OaiAdapter;
  now?: () => number;
}) {
  const now = deps.now ?? Date.now;
  const dailyLimit = deps.dailyLimit ?? SIGI_DAILY_LIMIT_FREE;
  const adminPoolUpload = deps.adminPoolUpload ?? true;
  const doi = deps.doi ?? createMockDoiAdapter();
  const oai = deps.oai ?? createMockOaiAdapter();
  const records = seedCatalog(now());
  const index = createChunkIndex(
    seedRagChunks(
      records.map((record) => ({
        id: record.id,
        excerpt: record.excerpt,
        url: record.url,
        license: record.license,
        status: record.status,
        scope: record.scope,
        ownerId: record.ownerId,
      })),
    ),
  );
  const cache = new Map<string, CacheEntry>();
  const daily = new Map<string, number>();
  const questions = new Map<string, StoredQuestion>();
  const personalFiles = new Map<string, { ownerId: string; text: string; title: string }>();
  const jobs = new Map<string, BulkJob>();
  const jobItems = new Map<string, HarvestRecord[]>();
  const contributions = new Map<
    string,
    {
      id: string;
      ownerId: string;
      personalFileId: string;
      title: string;
      text: string;
      sourceUrl: string;
      license: string;
      doi: string;
      pmid: string;
      topic: string;
      branch: string;
      level: string;
      language: string;
      status: ContributionStatus;
      extraction: ExtractionResult | null;
      poolRecordIds: string[];
      createdAt: number;
    }
  >();
  const proposalCounts = new Map<string, number>();

  function decodeBase64(value: string): string {
    return Buffer.from(value, 'base64').toString('utf8');
  }

  function requireAdmin(accessToken: string | undefined) {
    const { user } = deps.identity.requireUser(accessToken);
    if (user.role !== 'admin') {
      throw new AuthError('Bu işlem yönetici hesabına özeldir', 403);
    }
    if (!user.totpEnabled) {
      throw new AuthError('Admin için 2FA zorunlu', 403);
    }
    return user;
  }

  function syncChunks(record: CatalogRecord) {
    if (record.metadataOnly || record.flagged || record.retracted || !record.excerpt.trim()) {
      index.replaceDocument(record.id, []);
      return;
    }
    const parts = chunkText(record.excerpt);
    const next: RagChunk[] = parts.map((icerik, chunk_id) => ({
      schema_version: SIGI_SCHEMA_VERSION,
      document_id: record.id,
      chunk_id,
      kapsam: record.scope,
      kullanici_id: record.ownerId,
      dogrulama_durumu: record.status,
      brans: [record.branch],
      kaynak_turu: record.sourceKind,
      kaynak_url: record.url,
      lisans_notu: record.license,
      icerik,
      dil: record.language,
    }));
    index.replaceDocument(record.id, next);
  }

  function resyncAllChunks() {
    for (const record of records) {
      syncChunks(record);
    }
  }

  function usedToday(userId: string): number {
    return daily.get(`${userId}:${dayKey(now())}`) ?? 0;
  }

  function bumpDaily(userId: string): number {
    const key = `${userId}:${dayKey(now())}`;
    const next = (daily.get(key) ?? 0) + 1;
    daily.set(key, next);
    return next;
  }

  function toContributionView(contribution: {
    id: string;
    personalFileId: string;
    title: string;
    status: ContributionStatus;
    extraction: ExtractionResult | null;
    poolRecordIds: string[];
  }): ContributionView {
    return {
      schema_version: SIGI_SCHEMA_VERSION,
      id: contribution.id,
      personalFileId: contribution.personalFileId,
      title: contribution.title,
      status: contribution.status,
      ...(contribution.extraction ? { karar: contribution.extraction.karar, gerekce: contribution.extraction.gerekce } : {}),
      bulunan_sorunlar: contribution.extraction?.bulunan_sorunlar ?? [],
      bilgi_karti_sayisi: contribution.extraction?.bilgi_kartlari.length ?? 0,
      poolRecordIds: contribution.poolRecordIds,
    };
  }

  function removeContributionChunks(contribution: { poolRecordIds: string[] }) {
    for (const recordId of contribution.poolRecordIds) {
      index.replaceDocument(recordId, []);
      const at = records.findIndex((record) => record.id === recordId);
      if (at >= 0) records.splice(at, 1);
    }
  }

  function publishKnowledgeCards(
    contribution: {
      id: string;
      ownerId: string;
      title: string;
      sourceUrl: string;
      license: string;
      doi: string;
      pmid: string;
      topic: string;
      branch: string;
      poolRecordIds: string[];
    },
    cards: KnowledgeCard[],
    reason: string,
  ) {
    removeContributionChunks(contribution);
    contribution.poolRecordIds = [];
    for (const [indexInCards, card] of cards.entries()) {
      const record: CatalogRecord = {
        id: randomUUID(),
        schemaVersion: SIGI_SCHEMA_VERSION,
        title: `${contribution.title} · kart ${indexInCards + 1}`,
        journal: 'Kullanıcı katkısı',
        year: new Date(now()).getUTCFullYear(),
        doi: contribution.doi,
        pmid: contribution.pmid,
        url: contribution.sourceUrl,
        license: contribution.license,
        excerpt: card.metin,
        topic: (contribution.topic || contribution.title).toLocaleLowerCase('tr'),
        status: 'inceleme_bekliyor',
        scope: 'genel',
        origin: 'contribution',
        ownerId: contribution.ownerId,
        retracted: false,
        linkOk: contribution.sourceUrl.startsWith('https://'),
        flagged: false,
        qualityFlags: [],
        reviewNote: reason,
        lastCheckedAt: now(),
        sourceKind: 'bilgi_karti',
        branch: contribution.branch === 'medicine' || contribution.branch === 'pharmacy' || contribution.branch === 'midwifery' || contribution.branch === 'dentistry'
          ? contribution.branch
          : 'nursing',
        metadataOnly: false,
        language: 'tr',
        trustTier: 'diger',
        updatedAt: now(),
      };
      records.push(record);
      syncChunks(record);
      contribution.poolRecordIds.push(record.id);
    }
    cache.clear();
  }

  function applyExtraction(contribution: {
    id: string;
    ownerId: string;
    title: string;
    text: string;
    sourceUrl: string;
    license: string;
    doi: string;
    pmid: string;
    topic: string;
    branch: string;
    level: string;
    language: string;
    status: ContributionStatus;
    extraction: ExtractionResult | null;
    poolRecordIds: string[];
  }) {
    const extraction = extractContribution({
      title: contribution.title,
      text: contribution.text,
      sourceUrl: contribution.sourceUrl,
      license: contribution.license,
      doi: contribution.doi || undefined,
      pmid: contribution.pmid || undefined,
      topic: contribution.topic || undefined,
      branch: contribution.branch || undefined,
      level: contribution.level || undefined,
      language: contribution.language || undefined,
      existing: records.map((record) => ({
        id: record.id,
        doi: record.doi,
        pmid: record.pmid,
        url: record.url,
        title: record.title,
      })),
    });
    contribution.extraction = extraction;
    if (extraction.karar === 'reddet') {
      removeContributionChunks(contribution);
      contribution.poolRecordIds = [];
      contribution.status = 'reddedildi';
      return;
    }
    publishKnowledgeCards(contribution, extraction.bilgi_kartlari, extraction.gerekce);
    contribution.status = 'inceleme_bekliyor';
  }

  function processPendingContributions() {
    const pending = [...contributions.values()].filter(
      (item) => item.status === 'karantina' || item.status === 'inceleme_bekliyor',
    );
    for (const contribution of pending) {
      applyExtraction(contribution);
    }
    return {
      processed: pending.length,
      contributions: pending.map(toContributionView),
    };
  }

  function toView(record: CatalogRecord): PoolRecordView {
    return {
      schema_version: SIGI_SCHEMA_VERSION,
      id: record.id,
      title: record.title,
      excerpt: record.excerpt,
      status: record.status,
      scope: record.scope,
      origin: record.origin,
      license: record.license,
      sourceUrl: record.url,
      ...(record.doi ? { doi: record.doi } : {}),
      ...(record.pmid ? { pmid: record.pmid } : {}),
      flagged: record.flagged,
      qualityFlags: record.qualityFlags,
      ...(record.reviewNote ? { reviewNote: record.reviewNote } : {}),
      updatedAt: record.updatedAt,
    };
  }

  async function intakeCandidate(
    ownerId: string,
    parsed: {
      title: string;
      text: string;
      sourceUrl: string;
      license: string;
      doi?: string | undefined;
      pmid?: string | undefined;
      filename?: string | undefined;
      sizeBytes?: number | undefined;
      pageCount?: number | undefined;
      sourceKind?: SourceKind | undefined;
      branch?: RagBranch | undefined;
      journal?: string | undefined;
      year?: number | undefined;
      fileBase64?: string | undefined;
      mime?: string | undefined;
      language?: 'tr' | 'en' | undefined;
      trustTier?: 'resmi_kurum' | 'akademik' | 'diger' | undefined;
    },
    origin: PoolOrigin,
    options: { autoApprove: boolean; scope: PoolScope },
  ): Promise<IngestResult> {
    const text = decodeUploadText(
      { text: parsed.text, fileBase64: parsed.fileBase64, mime: parsed.mime },
      decodeBase64,
    );
    const resolved = parsed.doi ? await doi.resolve(parsed.doi) : null;
    const verified = verifyPoolCandidate({
      title: parsed.title,
      text,
      sourceUrl: parsed.sourceUrl,
      license: parsed.license,
      doi: parsed.doi,
      pmid: parsed.pmid,
      journal: parsed.journal ?? resolved?.journal,
      year: parsed.year ?? resolved?.year,
      existing: records.map((record) => ({
        id: record.id,
        doi: record.doi,
        pmid: record.pmid,
        url: record.url,
        title: record.title,
      })),
      doiExists: resolved ? resolved.exists : parsed.doi ? false : undefined,
      retracted: resolved?.retracted,
    });
    if (!verified.piiClear) {
      throw new SigiError(verified.reasons.join(' '), 422);
    }
    if (!verified.licenseOk && !verified.metadataOnly) {
      throw new SigiError(verified.reasons.join(' ') || 'Lisans veya kaynak doğrulanamadı', 422);
    }
    if (
      looksCopyrightedMaterial({
        title: parsed.title,
        text,
        license: parsed.license,
        sourceKind: parsed.sourceKind,
      }) &&
      options.autoApprove
    ) {
      throw new SigiError('Telifli ders kitabı veya slayt onaylı olamaz', 422);
    }
    if (verified.duplicateOf) {
      const existing = records.find((record) => record.id === verified.duplicateOf);
      return {
        schema_version: SIGI_SCHEMA_VERSION,
        id: verified.duplicateOf,
        status: existing?.status ?? 'inceleme_bekliyor',
        scope: existing?.scope ?? options.scope,
        origin: existing?.origin ?? origin,
        chunks: existing ? chunkText(existing.excerpt).length : 0,
        piiClear: true,
        licenseOk: verified.licenseOk,
        sourceChecked: verified.sourceChecked,
        duplicate: true,
        metadataOnly: existing?.metadataOnly ?? false,
        reasons: verified.reasons,
        ...(parsed.filename ? { filename: parsed.filename } : {}),
        ...(parsed.sizeBytes !== undefined ? { sizeBytes: parsed.sizeBytes } : {}),
        ...(parsed.pageCount ? { pageCount: parsed.pageCount } : {}),
      };
    }
    const status: PoolStatus =
      options.autoApprove && verified.approved ? 'onayli' : 'inceleme_bekliyor';
    const record: CatalogRecord = {
      id: randomUUID(),
      schemaVersion: SIGI_SCHEMA_VERSION,
      title: parsed.title,
      journal: parsed.journal ?? resolved?.journal ?? 'Aday kayıt',
      year: parsed.year ?? resolved?.year ?? new Date(now()).getUTCFullYear(),
      doi: parsed.doi ?? '',
      pmid: parsed.pmid ?? '',
      url: parsed.sourceUrl,
      license: parsed.license,
      excerpt: verified.metadataOnly ? parsed.title : verified.cleanedText,
      topic: parsed.title.toLocaleLowerCase('tr'),
      status,
      scope: options.scope,
      origin,
      ownerId,
      retracted: Boolean(resolved?.retracted),
      linkOk: parsed.sourceUrl.startsWith('https://'),
      flagged: false,
      qualityFlags: [],
      reviewNote: verified.reasons.length > 0 ? verified.reasons.join('; ') : null,
      lastCheckedAt: now(),
      sourceKind: parsed.sourceKind ?? (parsed.filename?.toLowerCase().endsWith('.pdf') ? 'pdf' : 'makale_url'),
      branch: parsed.branch ?? 'nursing',
      metadataOnly: verified.metadataOnly,
      language: parsed.language ?? detectLanguage(`${parsed.title} ${verified.cleanedText}`),
      trustTier: parsed.trustTier ?? matchAllowlist(parsed.sourceUrl)?.tier ?? 'diger',
      updatedAt: now(),
    };
    records.push(record);
    syncChunks(record);
    runHourlySourceCheck(records, now());
    resyncAllChunks();
    cache.clear();
    return {
      schema_version: SIGI_SCHEMA_VERSION,
      id: record.id,
      status: record.status,
      scope: record.scope,
      origin,
      chunks: verified.metadataOnly ? 0 : chunkText(record.excerpt).length,
      piiClear: verified.piiClear,
      licenseOk: verified.licenseOk,
      sourceChecked: verified.sourceChecked,
      duplicate: false,
      metadataOnly: verified.metadataOnly,
      reasons: verified.reasons,
      ...(parsed.filename ? { filename: parsed.filename } : {}),
      ...(parsed.sizeBytes !== undefined ? { sizeBytes: parsed.sizeBytes } : {}),
      ...(parsed.pageCount ? { pageCount: parsed.pageCount } : {}),
    };
  }

  async function collectHarvest(
    userId: string,
    parsed: {
      urls: string[];
      oai?: { set?: string | undefined; from?: string | undefined; until?: string | undefined } | undefined;
      harvest?: Array<'oai' | 'pmc' | 'europepmc' | 'who' | 'cdc' | 'nih' | 'saglik' | 'openstax'> | undefined;
      limit?: number | undefined;
    },
  ): Promise<HarvestRecord[]> {
    const items: HarvestRecord[] = [];
    if (parsed.oai || parsed.harvest?.includes('oai')) {
      await deps.cost.runPaidCall({
        userId,
        actorPseudonym: pseudonymFor(userId),
        kind: 'web_search',
        amountUsd: 0,
        allowWhenPaidDisabled: true,
        execute: async () => {
          for (const record of harvestOaiRecords(await oai.listRecords(parsed.oai ?? {}))) {
            items.push({
              title: record.title,
              url: record.url,
              ...(record.doi ? { doi: record.doi } : {}),
              license: record.license,
              journal: record.journal,
              year: record.year,
              date: record.date,
              ...(record.fullText ? { fullText: record.fullText } : {}),
              language: detectLanguage(`${record.title} ${record.fullText ?? ''}`),
              trustTier: 'akademik',
            });
          }
        },
      });
    }
    const named = (parsed.harvest ?? []).filter((name) => name !== 'oai');
    if (named.length > 0) {
      items.push(...harvestNamedSources(named, parsed.limit ?? FIRST_INGEST_LIMIT));
    }
    for (const url of parsed.urls) {
      items.push(mockFetchUrl(url));
    }
    if (items.length === 0 && parsed.limit) {
      items.push(...mockFirstIngestRecords(parsed.limit));
    }
    const cap = parsed.limit ?? FIRST_INGEST_LIMIT;
    return items.slice(0, Math.min(cap, items.length));
  }

  async function runBulkJob(userId: string, job: BulkJob, items: HarvestRecord[], branch: RagBranch): Promise<BulkJob> {
    job.status = 'running';
    const budget = job.budgetUsd ?? BULK_BUDGET_USD;
    const processed = new Set(job.processedUrls ?? []);
    let approved = 0;
    for (const item of items) {
      if (processed.has(item.url)) continue;
      if ((job.spentUsd ?? 0) + BULK_RECORD_COST_USD > budget) {
        job.status = 'stopped';
        job.notice = 'Bütçe aşıldı; toplu alım durdu';
        return job;
      }
      try {
        if (item.fail) {
          throw new SigiError('Kaynak alınamadı', 422);
        }
        if (!item.url.startsWith('https://')) {
          throw new SigiError('Kaynak bağlantısı https olmalıdır', 422);
        }
        const allowed = matchAllowlist(item.url);
        if (!allowed) {
          throw new SigiError('Kaynak izin listesinde yok', 422);
        }
        const license = classifyBulkLicense({
          license: item.license,
          sourceUrl: item.url,
          paywalled: item.paywalled,
        });
        if (license.decision === 'hold') {
          await intakeCandidate(
            userId,
            {
              title: item.title,
              text: item.title,
              sourceUrl: item.url,
              license: '',
              doi: item.doi,
              pmid: item.pmid,
              journal: item.journal,
              year: item.year,
              sourceKind: 'makale_url',
              branch,
              language: item.language,
              trustTier: allowed.tier,
            },
            'admin',
            { autoApprove: false, scope: 'genel' },
          );
          job.licenseHold = [...(job.licenseHold ?? []), { url: item.url, reason: license.reason }];
          job.done += 1;
          processed.add(item.url);
          job.processedUrls = [...processed];
          continue;
        }
        if (license.decision === 'reject') {
          throw new SigiError(license.reason, 422);
        }
        await deps.cost.runPaidCall({
          userId,
          actorPseudonym: pseudonymFor(userId),
          kind: 'embedding',
          amountUsd: 0,
          allowWhenPaidDisabled: true,
          execute: async () => {
            mockEmbed(`${item.title} ${item.fullText ?? ''}`);
          },
        });
        const result = await intakeCandidate(
          userId,
          {
            title: item.title,
            text: license.decision === 'metadata_only' ? item.title : (item.fullText ?? item.title),
            sourceUrl: item.url,
            license: license.decision === 'metadata_only' ? '' : item.license,
            doi: item.doi,
            pmid: item.pmid,
            journal: item.journal,
            year: item.year,
            sourceKind: 'makale_url',
            branch,
            language: item.language,
            trustTier: allowed.tier,
          },
          'admin',
          { autoApprove: license.decision === 'full', scope: 'genel' },
        );
        job.spentUsd = Number(((job.spentUsd ?? 0) + BULK_RECORD_COST_USD).toFixed(4));
        if (result.status === 'onayli') {
          approved += 1;
          if (approved % SAMPLE_EVERY === 0) {
            job.sampleIds = [...(job.sampleIds ?? []), result.id];
          }
        }
        job.done += 1;
        processed.add(item.url);
        job.processedUrls = [...processed];
      } catch (error) {
        job.failed += 1;
        job.done += 1;
        job.errors.push({
          url: item.url,
          reason: error instanceof Error ? error.message : 'Kaynak alınamadı',
        });
        processed.add(item.url);
        job.processedUrls = [...processed];
      }
    }
    job.status = 'done';
    return job;
  }

  function verifyCitations(citations: Citation[], userId: string, locale: 'tr' | 'en' = 'tr'): Citation[] {
    const verified: Citation[] = [];
    for (const citation of citations) {
      const parsed = citationSchema.safeParse(citation);
      if (!parsed.success) continue;
      const record = findByCitation(records, parsed.data);
      if (!record || record.retracted || record.flagged) continue;
      if (record.scope === 'genel' && record.status !== 'onayli') continue;
      if (record.scope === 'kisisel' && record.ownerId !== userId) continue;
      verified.push(toCitationForLocale(record, locale));
    }
    return verified;
  }

  async function answer(accessToken: string | undefined, body: unknown): Promise<SigiChatResponse> {
    const { user } = deps.identity.requireUser(accessToken);
    const parsed = sigiChatRequestSchema.parse(body);
    const used = usedToday(user.id);

    const command = parsed.message.trim();
    if (command === '/havuza-oner' || command.startsWith('/havuza-oner ')) {
      return emptyResponse('answer', used, dailyLimit, {
        sections: [
          {
            badge: 'general',
            text: 'Ortak havuza önermek için rıza gerekir: Bu dosyayı paylaşma hakkım var, ortak havuzda kullanılmasına izin veriyorum. Rıza olmadan dosya karantinaya alınmaz.',
            citations: [],
            generalNote: GENERAL_KNOWLEDGE_NOTE,
          },
        ],
      });
    }
    if (command === '/havuz-isle' || command.startsWith('/havuz-isle ')) {
      requireAdmin(accessToken);
      const processed = processPendingContributions();
      return emptyResponse('answer', used, dailyLimit, {
        sections: [
          {
            badge: 'general',
            text: `Havuz adayları işlendi: ${processed.processed}. Otomatik onay yok.`,
            citations: [],
            generalNote: GENERAL_KNOWLEDGE_NOTE,
          },
        ],
      });
    }

    if (detectEmergency(parsed.message)) {
      return emptyResponse('emergency', used, dailyLimit, {
        simulationStopped: true,
        emergencyNumber: SIGI_EMERGENCY_NUMBER,
        sections: [
          {
            badge: 'general',
            text: 'Acil bir durum olabilir. Simülasyon durdu. Hemen 112’yi arayın.',
            citations: [],
            generalNote: GENERAL_KNOWLEDGE_NOTE,
          },
        ],
      });
    }

    if (used >= dailyLimit) {
      return emptyResponse('limit', used, dailyLimit, {
        sections: [{ badge: 'general', text: SIGI_DAILY_LIMIT_MESSAGE, citations: [], generalNote: GENERAL_KNOWLEDGE_NOTE }],
      });
    }

    if (asksClinicalAdvice(parsed.message)) {
      bumpDaily(user.id);
      return emptyResponse('clinical_boundary', usedToday(user.id), dailyLimit, {
        sections: [
          {
            badge: 'general',
            text: SIGI_CLINICAL_BOUNDARY_MESSAGE,
            citations: [],
            generalNote: GENERAL_KNOWLEDGE_NOTE,
          },
        ],
      });
    }

    const personal = parsed.personalFileId ? personalFiles.get(parsed.personalFileId) : undefined;
    if (parsed.personalFileId && (!personal || personal.ownerId !== user.id)) {
      throw new SigiError('Kişisel dosya bulunamadı', 404);
    }

    const cacheKey = faqCacheKey({
      locale: parsed.locale,
      message: parsed.message,
      scientificSearch: parsed.scientificSearch,
    });
    if (!personal) {
      const hit = cache.get(cacheKey);
      if (hit && !hit.personal) {
        return { ...hit.response, cached: true, quotaUsed: used, quotaLimit: dailyLimit };
      }
    }

    const poolHits = searchCatalog(records, parsed.message, SIGI_MAX_POOL_CHUNKS, user.id);
    const allowedIds = new Set(searchableRecords(records, user.id).map((record) => record.id));
    const chunkHits = index
      .search(parsed.message, user.id, SIGI_MAX_POOL_CHUNKS)
      .filter((chunk) => allowedIds.has(chunk.document_id));
    const scientificHits = parsed.scientificSearch
      ? searchCatalog(records, parsed.message, SIGI_MAX_POOL_CHUNKS, user.id)
      : [];
    const chunks = [
      ...chunkHits.map((chunk) => stripHiddenInstructions(chunk.icerik)),
      ...poolHits.map((record) => stripHiddenInstructions(record.excerpt)),
      ...(personal ? [stripHiddenInstructions(personal.text)] : []),
    ].slice(0, SIGI_MAX_POOL_CHUNKS);

    let modelText: string;
    try {
      modelText = await deps.cost.runPaidCall({
        userId: user.id,
        actorPseudonym: pseudonymFor(user.id),
        kind: 'model',
        amountUsd: 0,
        allowWhenPaidDisabled: true,
        execute: () =>
          deps.llm.complete({
            question: parsed.message,
            chunks,
            locale: parsed.locale,
          }),
      });
    } catch (error) {
      if (error instanceof PaidCallError) {
        throw error;
      }
      return emptyResponse('unavailable', used, dailyLimit, {
        sections: [
          {
            badge: 'general',
            text: 'Sigi şu anda yanıt üretemiyor. Acil durumda 112’yi arayın.',
            citations: [],
            generalNote: GENERAL_KNOWLEDGE_NOTE,
          },
        ],
      });
    }

    const sections: SigiSection[] = [];
    if (poolHits.length > 0) {
      const citations = verifyCitations(
        poolHits.map((record) => toCitationForLocale(record, parsed.locale)),
        user.id,
        parsed.locale,
      );
      if (citations.length > 0) {
        const grounded = groundSourcedText(modelText, chunks);
        if (grounded.sourced) {
          sections.push({
            badge: parsed.scientificSearch ? 'scientific' : 'sourced',
            text: clipResponse(grounded.sourced),
            citations,
          });
        }
        if (grounded.general) {
          sections.push({
            badge: 'general',
            text: clipResponse(grounded.general),
            citations: [],
            generalNote: GENERAL_KNOWLEDGE_NOTE,
          });
        }
      }
    }
    if (scientificHits.length > 0 && parsed.scientificSearch) {
          const citations = verifyCitations(
            scientificHits.map((record) => toCitationForLocale(record, parsed.locale)),
            user.id,
            parsed.locale,
          );
      if (citations.length > 0 && !sections.some((section) => section.badge === 'scientific')) {
        sections.push({
          badge: 'scientific',
          text: clipResponse(scientificHits.map((record) => record.excerpt).join(' ')),
          citations,
        });
      }
    }
    if (sections.length === 0) {
      const generalText = containsUnsourcedClinicalDetail(`${parsed.message} ${modelText}`)
        ? SIGI_CLINICAL_BOUNDARY_MESSAGE
        : `${SIGI_NO_SOURCE_MESSAGE} ${modelText}`;
      sections.push({
        badge: 'general',
        text: clipResponse(generalText),
        citations: [],
        generalNote: GENERAL_KNOWLEDGE_NOTE,
      });
    } else if (modelText && poolHits.length === 0) {
      sections.push({
        badge: 'general',
        text: clipResponse(containsUnsourcedClinicalDetail(modelText) ? SIGI_CLINICAL_BOUNDARY_MESSAGE : modelText),
        citations: [],
        generalNote: GENERAL_KNOWLEDGE_NOTE,
      });
    }

    for (const section of sections) {
      if (section.badge === 'general' && containsUnsourcedClinicalDetail(section.text)) {
        section.text = SIGI_CLINICAL_BOUNDARY_MESSAGE;
        section.citations = [];
      }
    }

    const invented = sections.flatMap((section) => section.citations).filter((citation) => {
      return !findByCitation(records, citation);
    });
    if (invented.length > 0) {
      throw new SigiError('Doğrulanmamış atıf reddedildi', 500);
    }

    const nextUsed = bumpDaily(user.id);
    const response: SigiChatResponse = {
      schema_version: SIGI_SCHEMA_VERSION,
      kind: 'answer',
      sections,
      educationWarning: SIGI_EDUCATION_WARNING,
      simulationStopped: false,
      quotaUsed: nextUsed,
      quotaLimit: dailyLimit,
      cached: false,
    };

    if (!personal) {
      cache.set(cacheKey, { ownerId: null, personal: false, response });
    } else {
      cache.set(`personal:${user.id}:${cacheKey}`, { ownerId: user.id, personal: true, response });
    }
    return response;
  }

  return {
    records,
    cache,
    answer,
    async *stream(accessToken: string | undefined, body: unknown) {
      const response = await answer(accessToken, { ...(typeof body === 'object' && body ? body : {}), stream: true });
      yield { type: 'meta' as const, response: { ...response, sections: [] } };
      for (const section of response.sections) {
        yield { type: 'section' as const, section };
      }
      yield { type: 'done' as const, response };
    },
    quota(accessToken: string | undefined) {
      const { user } = deps.identity.requireUser(accessToken);
      return { used: usedToday(user.id), limit: dailyLimit };
    },
    createQuestion(accessToken: string | undefined, body: unknown): SigiQuestion {
      deps.identity.requireUser(accessToken);
      const parsed = sigiQuestionRequestSchema.parse(body);
      const hits = searchCatalog(records, parsed.topic, 1, deps.identity.requireUser(accessToken).user.id);
      const source = hits[0];
      if (!source) {
        throw new SigiError(SIGI_NO_SOURCE_MESSAGE, 404);
      }
      const question: StoredQuestion = {
        schema_version: SIGI_SCHEMA_VERSION,
        id: randomUUID(),
        topic: parsed.topic,
        level: parsed.level,
        prompt:
          parsed.level === 'temel'
            ? `${source.topic} için doğru ifade hangisidir?`
            : `${source.title} kaydına göre doğru seçenek hangisidir?`,
        choices: [source.excerpt, 'Bu ifade kaynakta yoktur.', 'Kaynak bu konuyu reddeder.'],
        correctIndex: 0,
        citation: toCitationForLocale(source, 'tr'),
        explanation: source.excerpt,
      };
      questions.set(question.id, question);
      return {
        schema_version: question.schema_version,
        id: question.id,
        topic: question.topic,
        level: question.level,
        prompt: question.prompt,
        choices: question.choices,
      };
    },
    gradeAnswer(accessToken: string | undefined, body: unknown) {
      deps.identity.requireUser(accessToken);
      const parsed = sigiAnswerRequestSchema.parse(body);
      const question = questions.get(parsed.questionId);
      if (!question) throw new SigiError('Soru bulunamadı', 404);
      const correct = parsed.choiceIndex === question.correctIndex;
      return {
        schema_version: SIGI_SCHEMA_VERSION,
        correct,
        explanation: correct ? 'Doğru.' : question.explanation,
        citation: question.citation,
        badge: 'sourced' as const,
        educationWarning: SIGI_EDUCATION_WARNING,
      };
    },
    async submitCandidate(accessToken: string | undefined, body: unknown) {
      const user = requireAdmin(accessToken);
      if (!adminPoolUpload) {
        throw new SigiError('Havuza aday gönderme kapalı', 403);
      }
      const parsed = poolIngestSchema.parse(body);
      const result = await intakeCandidate(user.id, parsed, 'admin', { autoApprove: true, scope: 'genel' });
      deps.audit?.append({
        actorPseudonym: pseudonymFor(user.id),
        action: 'pool.admin_upload',
        detail: `${result.id}:${result.status}`,
      });
      return result;
    },
    async submitFromChat(accessToken: string | undefined, body: unknown) {
      const { user } = deps.identity.requireUser(accessToken);
      return intakeCandidate(user.id, poolFromChatSchema.parse(body), 'chat', {
        autoApprove: false,
        scope: 'genel',
      });
    },
    async submitFromShare(accessToken: string | undefined, body: unknown) {
      const { user } = deps.identity.requireUser(accessToken);
      return intakeCandidate(user.id, poolFromShareSchema.parse(body), 'share', {
        autoApprove: false,
        scope: 'genel',
      });
    },
    reviewCandidate(accessToken: string | undefined, body: unknown) {
      const user = requireAdmin(accessToken);
      const parsed = poolApproveSchema.parse(body);
      const record = records.find((item) => item.id === parsed.recordId);
      if (!record) throw new SigiError('Kayıt bulunamadı', 404);
      if (
        parsed.decision === 'onayli' &&
        (record.origin === 'contribution' ||
          looksCopyrightedMaterial({
            title: record.title,
            text: record.excerpt,
            license: record.license,
            sourceKind: record.sourceKind,
          }))
      ) {
        if (
          looksCopyrightedMaterial({
            title: record.title,
            text: record.excerpt,
            license: record.license,
            sourceKind: record.sourceKind,
          })
        ) {
          throw new SigiError('Telifli ders kitabı veya slayt onaylı olamaz', 422);
        }
      }
      record.status = parsed.decision;
      record.reviewNote = parsed.reason;
      record.updatedAt = now();
      for (const contribution of contributions.values()) {
        if (contribution.poolRecordIds.includes(record.id)) {
          contribution.status = parsed.decision === 'onayli' ? 'onayli' : 'reddedildi';
        }
      }
      runHourlySourceCheck(records, now());
      resyncAllChunks();
      cache.clear();
      deps.audit?.append({
        actorPseudonym: pseudonymFor(user.id),
        action: 'pool.review',
        detail: `${record.id}:${parsed.decision}:${parsed.reason}`,
      });
      return { schema_version: SIGI_SCHEMA_VERSION, id: record.id, status: record.status };
    },
    listMine(accessToken: string | undefined) {
      const { user } = deps.identity.requireUser(accessToken);
      const mine = records.filter((record) => record.ownerId === user.id).map(toView);
      return {
        schema_version: SIGI_SCHEMA_VERSION,
        pending: mine.filter((record) => record.status === 'inceleme_bekliyor').length,
        approved: mine.filter((record) => record.status === 'onayli').length,
        rejected: mine.filter((record) => record.status === 'reddedildi').length,
        records: mine,
      };
    },
    reviewQueue(accessToken: string | undefined) {
      requireAdmin(accessToken);
      const quality = runHourlySourceCheck(records, now());
      resyncAllChunks();
      return {
        schema_version: SIGI_SCHEMA_VERSION,
        records: records.filter((record) => record.status === 'inceleme_bekliyor').map(toView),
        contradictions: quality.contradictions,
        duplicates: quality.duplicates,
      };
    },
    listReviewAudit(accessToken: string | undefined) {
      requireAdmin(accessToken);
      const events = (deps.audit?.list() ?? [])
        .filter((event) => event.action === 'pool.review')
        .map((event) => ({
          schema_version: SIGI_SCHEMA_VERSION,
          id: event.id,
          at: event.at,
          actorPseudonym: event.actorPseudonym,
          action: event.action,
          detail: event.detail,
        }));
      return { schema_version: SIGI_SCHEMA_VERSION, events };
    },
    runQualityCheck(accessToken: string | undefined) {
      requireAdmin(accessToken);
      const quality = runHourlySourceCheck(records, now());
      resyncAllChunks();
      cache.clear();
      return {
        schema_version: SIGI_SCHEMA_VERSION,
        ...quality,
      };
    },
    refreshReferences(accessToken: string | undefined) {
      const user = requireAdmin(accessToken);
      const result = refreshReferenceData(records, now());
      resyncAllChunks();
      cache.clear();
      deps.audit?.append({
        actorPseudonym: pseudonymFor(user.id),
        action: 'pool.refresh',
        detail: `checked:${result.checked}`,
      });
      return result;
    },
    async savePersonalFile(accessToken: string | undefined, body: unknown) {
      const { user } = deps.identity.requireUser(accessToken);
      const parsed =
        typeof body === 'string'
          ? { schema_version: 1 as const, title: 'Kişisel dosya', text: body, sourceKind: 'pdf' as const }
          : personalFileSchema.parse(body);
      const text = decodeUploadText(
        { text: parsed.text, fileBase64: parsed.fileBase64, mime: parsed.mime },
        decodeBase64,
      );
      if (!text.trim()) {
        throw new SigiError('Dosya metni okunamadı', 400);
      }
      const id = randomUUID();
      personalFiles.set(id, { ownerId: user.id, text, title: parsed.title });
      const record: CatalogRecord = {
        id,
        schemaVersion: SIGI_SCHEMA_VERSION,
        title: parsed.title,
        journal: 'Kişisel dosya',
        year: new Date(now()).getUTCFullYear(),
        doi: '',
        pmid: '',
        url: 'https://local.medsight/personal',
        license: 'private',
        excerpt: stripHiddenInstructions(text),
        topic: parsed.title.toLocaleLowerCase('tr'),
        status: 'onayli',
        scope: 'kisisel',
        origin: 'share',
        ownerId: user.id,
        retracted: false,
        linkOk: true,
        flagged: false,
        qualityFlags: [],
        reviewNote: null,
        lastCheckedAt: now(),
        sourceKind: parsed.sourceKind,
        branch: 'nursing',
        metadataOnly: false,
        language: 'tr',
        trustTier: 'diger',
        updatedAt: now(),
      };
      records.push(record);
      syncChunks(record);
      return { id };
    },
    async startBulkIngest(accessToken: string | undefined, body: unknown) {
      const user = requireAdmin(accessToken);
      const parsed = bulkIngestSchema.parse(body);
      if (!parsed.dryRun && !parsed.confirm && !parsed.resumeJobId) {
        throw new SigiError('Onaysız toplu alım başlamaz', 409);
      }
      if (parsed.confirm && !parsed.approvedDryRunId && !parsed.resumeJobId) {
        throw new SigiError('Onaysız toplu alım başlamaz', 409);
      }

      let items: HarvestRecord[] = [];
      let job: BulkJob;
      if (parsed.resumeJobId) {
        const existing = jobs.get(parsed.resumeJobId);
        const stored = jobItems.get(parsed.resumeJobId);
        if (!existing || !stored) throw new SigiError('Toplu iş bulunamadı', 404);
        job = existing;
        items = stored;
      } else if (parsed.confirm && parsed.approvedDryRunId) {
        const dry = jobs.get(parsed.approvedDryRunId);
        const stored = jobItems.get(parsed.approvedDryRunId);
        if (!dry || !dry.dryRun || !stored) {
          throw new SigiError('Onaysız toplu alım başlamaz', 409);
        }
        items = stored;
        job = {
          ...dry,
          id: randomUUID(),
          status: 'queued',
          dryRun: false,
          done: 0,
          failed: 0,
          errors: [],
          licenseHold: [],
          sampleIds: [],
          processedUrls: [],
          spentUsd: 0,
        };
      } else {
        items = await collectHarvest(user.id, parsed);
        const budgetUsd = parsed.budgetUsd ?? BULK_BUDGET_USD;
        job = {
          schema_version: SIGI_SCHEMA_VERSION,
          id: randomUUID(),
          status: parsed.dryRun ? 'awaiting_approval' : 'queued',
          total: items.length,
          done: 0,
          failed: 0,
          estimatedUsd: Number((items.length * BULK_RECORD_COST_USD).toFixed(4)),
          dryRun: parsed.dryRun,
          errors: [],
          spentUsd: 0,
          budgetUsd,
          licenseHold: [],
          sampleIds: [],
          processedUrls: [],
        };
      }
      jobs.set(job.id, job);
      jobItems.set(job.id, items);
      deps.audit?.append({
        actorPseudonym: pseudonymFor(user.id),
        action: 'pool.bulk',
        detail: `${job.id}:${items.length}:${job.dryRun ? 'dry' : 'run'}`,
      });
      if (job.dryRun) {
        return job;
      }
      return runBulkJob(user.id, job, items, parsed.branch);
    },
    getBulkJob(accessToken: string | undefined, jobId: string) {
      requireAdmin(accessToken);
      const job = jobs.get(jobId);
      if (!job) throw new SigiError('Toplu iş bulunamadı', 404);
      return job;
    },
    topicTree(accessToken: string | undefined) {
      requireAdmin(accessToken);
      return { schema_version: SIGI_SCHEMA_VERSION, topics: topicCoverage(records) };
    },
    bulkReport(accessToken: string | undefined) {
      requireAdmin(accessToken);
      const today = new Date(now()).toISOString().slice(0, 10);
      const list = [...jobs.values()];
      return {
        schema_version: SIGI_SCHEMA_VERSION,
        date: today,
        jobs: list.length,
        done: list.reduce((sum, job) => sum + job.done, 0),
        failed: list.reduce((sum, job) => sum + job.failed, 0),
        spentUsd: Number(list.reduce((sum, job) => sum + (job.spentUsd ?? 0), 0).toFixed(4)),
        budgetUsd: BULK_BUDGET_USD,
      };
    },
    runEval(accessToken: string | undefined) {
      const user = requireAdmin(accessToken);
      let passed = 0;
      let firstPassed = 0;
      let firstTotal = 0;
      const termIssues: string[] = [];
      for (const question of evalSet.questions) {
        const hits = searchCatalog(records, question.prompt, SIGI_MAX_POOL_CHUNKS, user.id);
        const sourced = hits.length > 0;
        const text = hits.map((record) => record.excerpt).join(' ');
        if (scoreEvalAnswer({ question, sourced, text })) passed += 1;
        if (question.topicId.startsWith(evalSet.firstBranch)) {
          firstTotal += 1;
          if (scoreEvalAnswer({ question, sourced, text })) firstPassed += 1;
        }
        const english = hits.find((record) => record.language === 'en') ?? records.find((record) => record.language === 'en' && record.status === 'onayli');
        if (english && question.locale === 'tr') {
          termIssues.push(...checkTermErrors(text, english.excerpt, question.locale));
        }
      }
      return {
        schema_version: SIGI_SCHEMA_VERSION,
        total: evalSet.questions.length,
        passed,
        accuracy: passed / evalSet.questions.length,
        targetAccuracy: evalSet.targetAccuracy,
        firstBranchAccuracy: firstTotal === 0 ? 0 : firstPassed / firstTotal,
        termIssues: [...new Set(termIssues)],
      };
    },
    listPersonalFiles(accessToken: string | undefined) {
      const { user } = deps.identity.requireUser(accessToken);
      return {
        schema_version: SIGI_SCHEMA_VERSION,
        files: [...personalFiles.entries()]
          .filter(([, file]) => file.ownerId === user.id)
          .map(([id, file]) => ({ id, title: file.title })),
      };
    },
    proposeContribution(accessToken: string | undefined, body: unknown) {
      const { user } = deps.identity.requireUser(accessToken);
      const parsed = contributionProposeSchema.parse(body);
      const file = personalFiles.get(parsed.personalFileId);
      if (!file || file.ownerId !== user.id) {
        throw new SigiError('Kişisel dosya bulunamadı', 404);
      }
      const day = `${user.id}:${dayKey(now())}`;
      const used = proposalCounts.get(day) ?? 0;
      if (used >= CONTRIBUTION_DAILY_LIMIT) {
        throw new SigiError(CONTRIBUTION_REPEAT_LIMIT_MESSAGE, 429);
      }
      const pendingSame = [...contributions.values()].some(
        (item) =>
          item.ownerId === user.id &&
          item.personalFileId === parsed.personalFileId &&
          (item.status === 'karantina' || item.status === 'inceleme_bekliyor'),
      );
      if (pendingSame) {
        throw new SigiError(CONTRIBUTION_REPEAT_LIMIT_MESSAGE, 429);
      }
      proposalCounts.set(day, used + 1);
      const id = randomUUID();
      const copy = {
        id,
        ownerId: user.id,
        personalFileId: parsed.personalFileId,
        title: parsed.title ?? file.title,
        text: file.text,
        sourceUrl: parsed.sourceUrl,
        license: parsed.license,
        doi: parsed.doi ?? '',
        pmid: parsed.pmid ?? '',
        topic: parsed.topic ?? '',
        branch: parsed.branch ?? '',
        level: parsed.level ?? '',
        language: parsed.language ?? '',
        status: 'karantina' as const,
        extraction: null,
        poolRecordIds: [] as string[],
        createdAt: now(),
      };
      contributions.set(id, copy);
      applyExtraction(copy);
      return toContributionView(copy);
    },
    withdrawContribution(accessToken: string | undefined, body: unknown) {
      const { user } = deps.identity.requireUser(accessToken);
      const parsed = contributionWithdrawSchema.parse(body);
      const contribution = contributions.get(parsed.contributionId);
      if (!contribution || contribution.ownerId !== user.id) {
        throw new SigiError('Katkı bulunamadı', 404);
      }
      removeContributionChunks(contribution);
      contribution.status = 'geri_cekildi';
      contribution.poolRecordIds = [];
      cache.clear();
      return toContributionView(contribution);
    },
    listContributions(accessToken: string | undefined) {
      const { user } = deps.identity.requireUser(accessToken);
      return {
        schema_version: SIGI_SCHEMA_VERSION,
        contributions: [...contributions.values()]
          .filter((item) => item.ownerId === user.id)
          .map(toContributionView),
      };
    },
    processContributions(accessToken: string | undefined, body: unknown) {
      requireAdmin(accessToken);
      const parsed = contributionProcessSchema.parse(body ?? { schema_version: 1 });
      if (parsed.contributionId) {
        const contribution = contributions.get(parsed.contributionId);
        if (!contribution) throw new SigiError('Katkı bulunamadı', 404);
        applyExtraction(contribution);
        return { schema_version: SIGI_SCHEMA_VERSION, processed: 1, contributions: [toContributionView(contribution)] };
      }
      return { schema_version: SIGI_SCHEMA_VERSION, ...processPendingContributions() };
    },
    deletePersonalByOwner(userId: string) {
      index.deleteByOwner(userId);
      for (let i = records.length - 1; i >= 0; i -= 1) {
        const record = records[i];
        if (record?.ownerId === userId && (record.scope === 'kisisel' || record.origin === 'contribution')) {
          index.replaceDocument(record.id, []);
          records.splice(i, 1);
        }
      }
      for (const [id, file] of personalFiles) {
        if (file.ownerId === userId) personalFiles.delete(id);
      }
      for (const [id, contribution] of contributions) {
        if (contribution.ownerId === userId) contributions.delete(id);
      }
    },
    hourlyCheck() {
      const result = runHourlySourceCheck(records, now());
      resyncAllChunks();
      return result;
    },
    adminUploadEnabled() {
      return adminPoolUpload;
    },
    chunks() {
      return index.list();
    },
  };
}

export type SigiService = ReturnType<typeof createSigiService>;
