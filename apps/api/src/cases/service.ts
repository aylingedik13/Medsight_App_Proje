import {
  CASE_SCHEMA_VERSION,
  buildDailyStudySummary,
  buildDraftFromCaseReport,
  caseAnswerSchema,
  caseApproveSchema,
  caseCommentSchema,
  caseDraftRequestSchema,
  caseRateSchema,
  caseShareSchema,
  commentHasRequiredTag,
  draftFindingsGrounded,
  nodeMap,
  piiScanFailedClosed,
  scoreAnswer,
  stripCaseIdentifiers,
  validateCaseGraph,
  type CaseBranch,
  type CaseDiscussionTag,
  type CaseGraph,
  type RagChunk,
} from '@medsight/shared';
import { randomUUID } from 'node:crypto';
import { AuthError, type IdentityService } from '../identity/service.ts';
import type { UserRecord } from '../identity/types.ts';
import type { AuditLog } from '../privacy/audit.ts';
import { pseudonymFor } from '../privacy/publish-gate.ts';
import { seededCases } from './seed.ts';

export class CaseError extends Error {
  readonly status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = 'CaseError';
    this.status = status;
  }
}

type StoredVersion = {
  graph: CaseGraph;
};

type StoredCase = {
  id: string;
  currentVersion: number;
  versions: Map<number, StoredVersion>;
};

type StoredSession = {
  id: string;
  userId: string;
  caseId: string;
  caseVersion: number;
  nodeId: string;
  path: string[];
  answers: number;
  correct: number;
  startedAt: number;
  updatedAt: number;
  completed: boolean;
  stars: number | null;
};

type StoredComment = {
  id: string;
  caseId: string;
  userId: string;
  text: string;
  tag: CaseDiscussionTag;
  createdAt: number;
};

type StoredShare = {
  id: string;
  caseId: string;
  userId: string;
  createdAt: number;
};

export function createCaseService(deps: {
  identity: IdentityService;
  audit: AuditLog;
  listPoolChunks: () => RagChunk[];
  listNotes: (accessToken: string | undefined) => Array<{ title: string }>;
  listCards: (accessToken: string | undefined) => Array<{ prompt: string }>;
  now?: () => number;
}) {
  const now = deps.now ?? Date.now;
  const cases = new Map<string, StoredCase>();
  const sessions = new Map<string, StoredSession>();
  const comments = new Map<string, StoredComment>();
  const shares: StoredShare[] = [];

  for (const graph of seededCases) {
    const issues = validateCaseGraph(graph);
    if (issues.length > 0) {
      throw new Error(`Tohum vaka geçersiz: ${graph.id}`);
    }
    cases.set(graph.id, {
      id: graph.id,
      currentVersion: graph.version,
      versions: new Map([[graph.version, { graph }]]),
    });
  }

  function requireUser(accessToken: string | undefined): UserRecord {
    return deps.identity.requireUser(accessToken).user;
  }

  function requireAdmin(accessToken: string | undefined): UserRecord {
    const user = requireUser(accessToken);
    if (user.role !== 'admin' || !user.totpEnabled) {
      throw new AuthError('Bu işlem yönetici hesabına özeldir', 403);
    }
    return user;
  }

  function currentGraph(caseId: string): CaseGraph {
    const stored = cases.get(caseId);
    const version = stored?.versions.get(stored.currentVersion);
    if (!stored || !version) {
      throw new CaseError('Vaka bulunamadı', 404);
    }
    return version.graph;
  }

  function graphAt(caseId: string, version: number): CaseGraph {
    const graph = cases.get(caseId)?.versions.get(version)?.graph;
    if (!graph) {
      throw new CaseError('Vaka sürümü bulunamadı', 404);
    }
    return graph;
  }

  function publicCase(graph: CaseGraph) {
    return {
      schema_version: CASE_SCHEMA_VERSION,
      id: graph.id,
      version: graph.version,
      status: graph.status,
      fictional: graph.fictional,
      expertApproved: graph.expertApproved,
      branch: graph.branch,
      topic: graph.topic,
      title: graph.title,
      summary: graph.summary,
      levelCount: 3,
    };
  }

  function sessionView(session: StoredSession) {
    const graph = graphAt(session.caseId, session.caseVersion);
    const node = nodeMap(graph).get(session.nodeId);
    if (!node) {
      throw new CaseError('Oturum düğümü yok', 500);
    }
    const stepIndex = Math.max(1, session.path.length);
    return {
      schema_version: CASE_SCHEMA_VERSION,
      id: session.id,
      caseId: session.caseId,
      caseVersion: session.caseVersion,
      title: graph.title,
      summary: graph.summary,
      fictional: graph.fictional,
      expertApproved: graph.expertApproved,
      level: node.level,
      levelCount: 3,
      step: Math.min(stepIndex, 5),
      stepCount: 5,
      elapsedMs: Math.max(0, now() - session.startedAt),
      completed: session.completed,
      stars: session.stars,
      accuracy: session.answers === 0 ? null : Math.round((session.correct / session.answers) * 100),
      node: {
        id: node.id,
        kind: node.kind,
        prompt: node.prompt,
        findings: node.findings,
        concurrentPick: node.concurrentPick ?? null,
        outcomeLabel: node.outcomeLabel ?? null,
        choices: node.choices.map((choice) => ({ id: choice.id, label: choice.label })),
      },
      samplePath: session.completed ? graph.samplePath : [],
      educationWarning: 'MEDSIGHT eğitim amaçlıdır; tanı veya tedavi koymaz.',
    };
  }

  function branchOf(chunk: RagChunk): CaseBranch {
    if (chunk.brans.includes('pharmacy')) return 'pharmacy';
    if (chunk.brans.includes('midwifery')) return 'midwifery';
    return 'nursing';
  }

  return {
    listApproved(accessToken: string | undefined) {
      requireUser(accessToken);
      const items = [...cases.values()]
        .map((item) => item.versions.get(item.currentVersion)?.graph)
        .filter((graph): graph is CaseGraph => Boolean(graph && graph.status === 'onayli' && graph.expertApproved))
        .map(publicCase);
      return { schema_version: CASE_SCHEMA_VERSION, items };
    },

    getApproved(accessToken: string | undefined, caseId: string) {
      requireUser(accessToken);
      const graph = currentGraph(caseId);
      if (graph.status !== 'onayli' || !graph.expertApproved) {
        throw new CaseError('Vaka yayında değil', 404);
      }
      return publicCase(graph);
    },

    startOrResume(accessToken: string | undefined, caseId: string) {
      const user = requireUser(accessToken);
      const graph = currentGraph(caseId);
      if (graph.status !== 'onayli' || !graph.expertApproved) {
        throw new CaseError('Taslak vaka kullanıcıya açılmaz', 403);
      }
      const existing = [...sessions.values()].find(
        (item) => item.userId === user.id && item.caseId === caseId && !item.completed,
      );
      if (existing) {
        return sessionView(existing);
      }
      const session: StoredSession = {
        id: randomUUID(),
        userId: user.id,
        caseId,
        caseVersion: graph.version,
        nodeId: graph.startNodeId,
        path: [graph.startNodeId],
        answers: 0,
        correct: 0,
        startedAt: now(),
        updatedAt: now(),
        completed: false,
        stars: null,
      };
      sessions.set(session.id, session);
      return sessionView(session);
    },

    resumeOpen(accessToken: string | undefined) {
      const user = requireUser(accessToken);
      const open = [...sessions.values()]
        .filter((item) => item.userId === user.id && !item.completed)
        .sort((left, right) => right.updatedAt - left.updatedAt)[0];
      return {
        schema_version: CASE_SCHEMA_VERSION,
        session: open ? sessionView(open) : null,
      };
    },

    answer(accessToken: string | undefined, sessionId: string, body: unknown) {
      const user = requireUser(accessToken);
      const parsed = caseAnswerSchema.parse(body);
      const session = sessions.get(sessionId);
      if (!session || session.userId !== user.id) {
        throw new CaseError('Oturum bulunamadı', 404);
      }
      if (session.completed) {
        throw new CaseError('Vaka zaten tamamlandı', 409);
      }
      const graph = graphAt(session.caseId, session.caseVersion);
      const node = nodeMap(graph).get(session.nodeId);
      if (!node || node.kind !== 'step') {
        throw new CaseError('Bu adım yanıtlanamaz', 400);
      }
      const scored = scoreAnswer(node, parsed.choiceIds);
      if (!scored.nextNodeId) {
        throw new CaseError('Seçim geçersiz', 400);
      }
      session.answers += 1;
      if (scored.ok) session.correct += 1;
      session.nodeId = scored.nextNodeId;
      session.path.push(scored.nextNodeId);
      session.updatedAt = now();
      const next = nodeMap(graph).get(scored.nextNodeId);
      if (next?.kind === 'outcome') {
        session.completed = true;
      }
      return sessionView(session);
    },

    rate(accessToken: string | undefined, sessionId: string, body: unknown) {
      const user = requireUser(accessToken);
      const parsed = caseRateSchema.parse(body);
      const session = sessions.get(sessionId);
      if (!session || session.userId !== user.id) {
        throw new CaseError('Oturum bulunamadı', 404);
      }
      if (!session.completed) {
        throw new CaseError('Bitmeden yıldız verilmez', 400);
      }
      session.stars = parsed.stars;
      return sessionView(session);
    },

    share(accessToken: string | undefined, caseId: string, body: unknown) {
      const user = requireUser(accessToken);
      caseShareSchema.parse(body);
      const graph = currentGraph(caseId);
      if (graph.status !== 'onayli') {
        throw new CaseError('Taslak vaka paylaşılamaz', 403);
      }
      const done = [...sessions.values()].some(
        (item) => item.userId === user.id && item.caseId === caseId && item.completed,
      );
      if (!done) {
        throw new CaseError('Paylaşım için vaka tamamlanmalıdır', 400);
      }
      shares.push({ id: randomUUID(), caseId, userId: user.id, createdAt: now() });
      return { schema_version: CASE_SCHEMA_VERSION, shared: true, title: graph.title };
    },

    listComments(accessToken: string | undefined, caseId: string, tag?: string) {
      requireUser(accessToken);
      currentGraph(caseId);
      const items = [...comments.values()]
        .filter((item) => item.caseId === caseId)
        .filter((item) => (tag && commentHasRequiredTag(tag) ? item.tag === tag : true))
        .sort((left, right) => left.createdAt - right.createdAt)
        .map((item) => ({
          id: item.id,
          text: item.text,
          tag: item.tag,
          createdAt: item.createdAt,
        }));
      return { schema_version: CASE_SCHEMA_VERSION, items };
    },

    addComment(accessToken: string | undefined, caseId: string, body: unknown) {
      const user = requireUser(accessToken);
      const graph = currentGraph(caseId);
      if (graph.status !== 'onayli') {
        throw new CaseError('Taslak vakaya yorum yazılmaz', 403);
      }
      if (!body || typeof body !== 'object' || !commentHasRequiredTag((body as { tag?: unknown }).tag)) {
        throw new CaseError('Etiketsiz yorum eklenemez', 400);
      }
      const parsed = caseCommentSchema.parse(body);
      const scan = piiScanFailedClosed({ text: parsed.text });
      if (scan.blocked) {
        throw new CaseError('Yorum kişisel veri nedeniyle yayınlanmadı', 422);
      }
      const comment: StoredComment = {
        id: randomUUID(),
        caseId,
        userId: user.id,
        text: parsed.text,
        tag: parsed.tag,
        createdAt: now(),
      };
      comments.set(comment.id, comment);
      return { schema_version: CASE_SCHEMA_VERSION, id: comment.id, tag: comment.tag, text: comment.text };
    },

    dailySummary(accessToken: string | undefined) {
      const user = requireUser(accessToken);
      const start = new Date(now());
      start.setHours(0, 0, 0, 0);
      const today = [...sessions.values()].filter(
        (item) => item.userId === user.id && item.completed && item.updatedAt >= start.getTime(),
      );
      const notes = deps.listNotes(accessToken).map((item) => item.title);
      const cards = deps.listCards(accessToken).map((item) => item.prompt);
      const summary = buildDailyStudySummary({
        solvedCount: today.length,
        stars: today.map((item) => item.stars).filter((item): item is number => item !== null),
        accuracy: today.map((item) => (item.answers === 0 ? 0 : (item.correct / item.answers) * 100)),
        topics: today.map((item) => graphAt(item.caseId, item.caseVersion).topic),
        repeatedNotes: notes,
        repeatedCards: cards,
      });
      return { schema_version: CASE_SCHEMA_VERSION, ...summary };
    },

    templates(accessToken: string | undefined) {
      requireUser(accessToken);
      return {
        schema_version: CASE_SCHEMA_VERSION,
        items: [
          {
            branch: 'nursing',
            title: 'Hemşirelik vaka şablonu',
            steps: ['Başvuru özeti', 'İlk bakı ve eşzamanlı işlem', 'İzlem ve kayıt', 'Sonuç ve öğrenme notu'],
            cardPrompts: ['İlk bakıda hangi kayıtlar alınır?', 'Hangi bulgu yeniden değerlendirme ister?'],
          },
          {
            branch: 'pharmacy',
            title: 'Eczacılık vaka şablonu',
            steps: ['İlaç öyküsü', 'Etkileşim ve doz kontrolü', 'Danışmanlık notu', 'Sonuç ve öğrenme notu'],
            cardPrompts: ['Reçetede hangi alanlar doğrulanır?', 'Hangi etkileşim kaydı açılır?'],
          },
          {
            branch: 'midwifery',
            title: 'Ebelik vaka şablonu',
            steps: ['Gebelik öyküsü', 'İzlem bulguları', 'Eşzamanlı destek', 'Sonuç ve öğrenme notu'],
            cardPrompts: ['İzlemde hangi kayıt tutulur?', 'Hangi durumda kıdemliye haber verilir?'],
          },
        ],
      };
    },

    createDraft(accessToken: string | undefined, body: unknown) {
      const admin = requireAdmin(accessToken);
      const parsed = caseDraftRequestSchema.parse(body);
      const chunks = deps
        .listPoolChunks()
        .filter(
          (chunk) =>
            chunk.document_id === parsed.documentId &&
            chunk.kaynak_turu === 'vaka_raporu' &&
            chunk.kapsam === 'genel' &&
            chunk.dogrulama_durumu === 'onayli',
        );
      if (chunks.length === 0) {
        throw new CaseError('Kaynağı havuzda olmayan vaka üretilmez', 404);
      }
      const built = buildDraftFromCaseReport(
        chunks.map((chunk) => ({
          documentId: chunk.document_id,
          chunkId: `${chunk.document_id}:${chunk.chunk_id}`,
          text: chunk.icerik,
          branch: parsed.branch ?? branchOf(chunk),
        })),
      );
      if (!built.ok) {
        throw new CaseError(
          built.reason === 'missing_source' ? 'Kaynağı havuzda olmayan vaka üretilmez' : 'Taslak kaynaktan üretilemedi',
          422,
        );
      }
      const cleanedSummary = stripCaseIdentifiers(built.graph.summary);
      const graph: CaseGraph = {
        ...built.graph,
        id: `draft-${randomUUID()}`,
        summary: cleanedSummary || built.graph.summary,
        status: 'taslak',
        expertApproved: false,
      };
      if (draftFindingsGrounded(graph, chunks.map((chunk) => chunk.icerik).join(' ')).length > 0) {
        throw new CaseError('Taslakta kaynakta bulunmayan klinik bulgu var', 422);
      }
      cases.set(graph.id, {
        id: graph.id,
        currentVersion: 1,
        versions: new Map([[1, { graph }]]),
      });
      deps.audit.append({
        actorPseudonym: pseudonymFor(admin.id),
        action: 'case.draft',
        detail: graph.id,
      });
      return { schema_version: CASE_SCHEMA_VERSION, id: graph.id, status: graph.status, title: graph.title };
    },

    approve(accessToken: string | undefined, caseId: string, body: unknown) {
      const admin = requireAdmin(accessToken);
      const parsed = caseApproveSchema.parse(body);
      const stored = cases.get(caseId);
      const current = stored?.versions.get(stored.currentVersion);
      if (!stored || !current) {
        throw new CaseError('Vaka bulunamadı', 404);
      }
      if (!parsed.approved) {
        throw new CaseError('Onaylanmayan vaka yayına alınmaz', 400);
      }
      const next: CaseGraph = {
        ...current.graph,
        status: 'onayli',
        expertApproved: true,
        fictional: true,
      };
      stored.versions.set(stored.currentVersion, { graph: next });
      deps.audit.append({
        actorPseudonym: pseudonymFor(admin.id),
        action: 'case.approve',
        detail: caseId,
      });
      return publicCase(next);
    },

    publishNewVersion(accessToken: string | undefined, caseId: string, graph: CaseGraph) {
      requireAdmin(accessToken);
      const stored = cases.get(caseId);
      if (!stored) {
        throw new CaseError('Vaka bulunamadı', 404);
      }
      const issues = validateCaseGraph(graph);
      if (issues.length > 0) {
        throw new CaseError('Vaka grafiği geçersiz', 400);
      }
      const version = stored.currentVersion + 1;
      stored.currentVersion = version;
      stored.versions.set(version, { graph: { ...graph, id: caseId, version } });
      return publicCase(stored.versions.get(version)!.graph);
    },

    deleteByOwner(userId: string) {
      for (const [id, session] of sessions) {
        if (session.userId === userId) sessions.delete(id);
      }
      for (const [id, comment] of comments) {
        if (comment.userId === userId) comments.delete(id);
      }
    },
  };
}

export type CaseService = ReturnType<typeof createCaseService>;
