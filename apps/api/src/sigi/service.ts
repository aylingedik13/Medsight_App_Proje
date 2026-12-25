import {
  asksClinicalAdvice,
  checkLicenseAndSource,
  citationSchema,
  clipResponse,
  detectEmergency,
  faqCacheKey,
  GENERAL_KNOWLEDGE_NOTE,
  piiScanFailedClosed,
  poolApproveSchema,
  poolCandidateSchema,
  poolFromChatSchema,
  poolFromShareSchema,
  scanModeration,
  SIGI_CLINICAL_BOUNDARY_MESSAGE,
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
  type Citation,
  type PoolOrigin,
  type PoolRecordView,
  type SigiChatResponse,
  type SigiQuestion,
  type SigiSection,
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
  seedCatalog,
  toCitation,
  type CatalogRecord,
} from './catalog.ts';
import { refreshReferenceData, runHourlySourceCheck } from './hourly.ts';
import type { LlmAdapter } from './llm.ts';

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
  now?: () => number;
}) {
  const now = deps.now ?? Date.now;
  const dailyLimit = deps.dailyLimit ?? SIGI_DAILY_LIMIT_FREE;
  const adminPoolUpload = deps.adminPoolUpload ?? true;
  const records = seedCatalog(now());
  const cache = new Map<string, CacheEntry>();
  const daily = new Map<string, number>();
  const questions = new Map<string, StoredQuestion>();
  const personalFiles = new Map<string, { ownerId: string; text: string }>();

  function usedToday(userId: string): number {
    return daily.get(`${userId}:${dayKey(now())}`) ?? 0;
  }

  function bumpDaily(userId: string): number {
    const key = `${userId}:${dayKey(now())}`;
    const next = (daily.get(key) ?? 0) + 1;
    daily.set(key, next);
    return next;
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

  function intakeCandidate(
    ownerId: string,
    parsed: {
      title: string;
      text: string;
      sourceUrl: string;
      license: string;
      doi?: string | undefined;
      pmid?: string | undefined;
    },
    origin: PoolOrigin,
  ) {
    const text = stripHiddenInstructions(parsed.text);
    const pii = piiScanFailedClosed({ text: `${parsed.title}\n${text}` });
    if (pii.blocked || scanModeration(text).blocked) {
      throw new SigiError('Kayıt havuza alınamadı', 422);
    }
    const license = checkLicenseAndSource({ license: parsed.license, sourceUrl: parsed.sourceUrl });
    if (!license.allowed) {
      throw new SigiError('Lisans veya kaynak doğrulanamadı', 422);
    }
    const record: CatalogRecord = {
      id: randomUUID(),
      schemaVersion: SIGI_SCHEMA_VERSION,
      title: parsed.title,
      journal: 'Aday kayıt',
      year: new Date(now()).getUTCFullYear(),
      doi: parsed.doi ?? '',
      pmid: parsed.pmid ?? '',
      url: parsed.sourceUrl,
      license: parsed.license,
      excerpt: text,
      topic: parsed.title.toLocaleLowerCase('tr'),
      status: 'inceleme_bekliyor',
      scope: 'genel',
      origin,
      ownerId,
      retracted: false,
      linkOk: parsed.sourceUrl.startsWith('https://'),
      flagged: false,
      qualityFlags: [],
      reviewNote: null,
      lastCheckedAt: now(),
      updatedAt: now(),
    };
    records.push(record);
    runHourlySourceCheck(records, now());
    return {
      schema_version: SIGI_SCHEMA_VERSION,
      id: record.id,
      status: record.status,
      origin: record.origin,
      chunks: 1,
      piiClear: true,
      licenseOk: true,
      sourceChecked: true,
    };
  }

  function verifyCitations(citations: Citation[]): Citation[] {
    const verified: Citation[] = [];
    for (const citation of citations) {
      const parsed = citationSchema.safeParse(citation);
      if (!parsed.success) continue;
      const record = findByCitation(records, parsed.data);
      if (!record || record.status !== 'onayli' || record.retracted || record.flagged) continue;
      verified.push(toCitation(record));
    }
    return verified;
  }

  async function answer(accessToken: string | undefined, body: unknown): Promise<SigiChatResponse> {
    const { user } = deps.identity.requireUser(accessToken);
    const parsed = sigiChatRequestSchema.parse(body);
    const used = usedToday(user.id);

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

    const poolHits = searchCatalog(records, parsed.message, SIGI_MAX_POOL_CHUNKS);
    const scientificHits = parsed.scientificSearch
      ? searchCatalog(records, parsed.message, SIGI_MAX_POOL_CHUNKS)
      : [];
    const chunks = [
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
      const citations = verifyCitations(poolHits.map(toCitation));
      if (citations.length > 0) {
        sections.push({
          badge: parsed.scientificSearch ? 'scientific' : 'sourced',
          text: clipResponse(poolHits.map((record) => record.excerpt).join(' ')),
          citations,
        });
      }
    }
    if (scientificHits.length > 0 && parsed.scientificSearch) {
      const citations = verifyCitations(scientificHits.map(toCitation));
      if (citations.length > 0 && !sections.some((section) => section.badge === 'scientific')) {
        sections.push({
          badge: 'scientific',
          text: clipResponse(scientificHits.map((record) => record.excerpt).join(' ')),
          citations,
        });
      }
    }
    if (sections.length === 0) {
      sections.push({
        badge: 'general',
        text: clipResponse(`${SIGI_NO_SOURCE_MESSAGE} ${modelText}`),
        citations: [],
        generalNote: GENERAL_KNOWLEDGE_NOTE,
      });
    } else if (modelText && poolHits.length === 0) {
      sections.push({
        badge: 'general',
        text: clipResponse(modelText),
        citations: [],
        generalNote: GENERAL_KNOWLEDGE_NOTE,
      });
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
      const hits = searchCatalog(records, parsed.topic, 1);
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
        citation: toCitation(source),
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
    submitCandidate(accessToken: string | undefined, body: unknown) {
      const { user } = deps.identity.requireUser(accessToken);
      if (!adminPoolUpload) {
        throw new SigiError('Havuza aday gönderme kapalı', 403);
      }
      if (user.role !== 'admin') {
        throw new AuthError('Bu işlem yönetici hesabına özeldir', 403);
      }
      return intakeCandidate(user.id, poolCandidateSchema.parse(body), 'admin');
    },
    submitFromChat(accessToken: string | undefined, body: unknown) {
      const { user } = deps.identity.requireUser(accessToken);
      return intakeCandidate(user.id, poolFromChatSchema.parse(body), 'chat');
    },
    submitFromShare(accessToken: string | undefined, body: unknown) {
      const { user } = deps.identity.requireUser(accessToken);
      return intakeCandidate(user.id, poolFromShareSchema.parse(body), 'share');
    },
    reviewCandidate(accessToken: string | undefined, body: unknown) {
      const { user } = deps.identity.requireUser(accessToken);
      if (user.role !== 'admin') {
        throw new AuthError('Bu işlem yönetici hesabına özeldir', 403);
      }
      const parsed = poolApproveSchema.parse(body);
      const record = records.find((item) => item.id === parsed.recordId);
      if (!record) throw new SigiError('Kayıt bulunamadı', 404);
      record.status = parsed.decision;
      record.reviewNote = parsed.reason ?? null;
      record.updatedAt = now();
      cache.clear();
      deps.audit?.append({
        actorPseudonym: pseudonymFor(user.id),
        action: 'pool.review',
        detail: `${record.id}:${parsed.decision}`,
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
      const { user } = deps.identity.requireUser(accessToken);
      if (user.role !== 'admin') {
        throw new AuthError('Bu işlem yönetici hesabına özeldir', 403);
      }
      const quality = runHourlySourceCheck(records, now());
      return {
        schema_version: SIGI_SCHEMA_VERSION,
        records: records
          .filter((record) => record.status === 'inceleme_bekliyor' || record.flagged)
          .map(toView),
        contradictions: quality.contradictions,
        duplicates: quality.duplicates,
      };
    },
    runQualityCheck(accessToken: string | undefined) {
      const { user } = deps.identity.requireUser(accessToken);
      if (user.role !== 'admin') {
        throw new AuthError('Bu işlem yönetici hesabına özeldir', 403);
      }
      const quality = runHourlySourceCheck(records, now());
      cache.clear();
      return {
        schema_version: SIGI_SCHEMA_VERSION,
        ...quality,
      };
    },
    refreshReferences(accessToken: string | undefined) {
      const { user } = deps.identity.requireUser(accessToken);
      if (user.role !== 'admin') {
        throw new AuthError('Bu işlem yönetici hesabına özeldir', 403);
      }
      const result = refreshReferenceData(records, now());
      cache.clear();
      deps.audit?.append({
        actorPseudonym: pseudonymFor(user.id),
        action: 'pool.refresh',
        detail: `checked:${result.checked}`,
      });
      return result;
    },
    savePersonalFile(accessToken: string | undefined, text: string) {
      const { user } = deps.identity.requireUser(accessToken);
      const id = randomUUID();
      personalFiles.set(id, { ownerId: user.id, text });
      return { id };
    },
    hourlyCheck() {
      return runHourlySourceCheck(records, now());
    },
    adminUploadEnabled() {
      return adminPoolUpload;
    },
  };
}

export type SigiService = ReturnType<typeof createSigiService>;
