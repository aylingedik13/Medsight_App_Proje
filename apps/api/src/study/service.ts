import {
  STUDY_SCHEMA_VERSION,
  buildStudySummary,
  decodeBase64Bytes,
  explainStudyTerm,
  inspectLectureFile,
  isCardDue,
  nextReviewState,
  quizFromNoteAndMarkers,
  studyJobRequestSchema,
  studyQuizRequestSchema,
  studyReminderRequestSchema,
  studyReviewRequestSchema,
  studyTermRequestSchema,
  type StudyCard,
  type StudyJobStatus,
  type StudyRejectReason,
  type StudySummary,
} from '@medsight/shared';
import type { CostService } from '../privacy/cost-service.ts';
import { PaidCallError } from '../privacy/cost-service.ts';
import { pseudonymFor } from '../privacy/publish-gate.ts';
import type { IdentityService } from '../identity/service.ts';

export class StudyError extends Error {
  readonly status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = 'StudyError';
    this.status = status;
  }
}

type StoredCard = StudyCard & {
  ownerId: string;
  summaryId: string;
  intervalDays: number;
  ease: number;
  dueAt: number;
};

type StoredSummary = StudySummary & {
  id: string;
  ownerId: string;
  createdAt: number;
};

type StoredJob = {
  id: string;
  ownerId: string;
  status: StudyJobStatus;
  cancelRequested: boolean;
  error?: string;
  reason?: StudyRejectReason;
  summaryId?: string;
};

const REJECT_MESSAGE: Record<StudyRejectReason, string> = {
  too_large: 'Dosya çok büyük. En fazla 8 MB yükleyin.',
  encrypted: 'Parolalı PDF açılamadı. Parolayı kaldırıp yeniden deneyin.',
  unsupported: 'Yalnızca PDF veya düz metin slayt özeti alınır.',
  empty_text: 'Dosyadan metin çıkmadı. Taranmış slayt için metin katmanı gerekir.',
  pii: 'Dosyada kişisel veri kategorisi bulundu. Özet üretilmedi.',
};

export function createStudyService(deps: {
  identity: IdentityService;
  cost: CostService;
  now?: () => number;
  jobDelayMs?: number;
}) {
  const now = deps.now ?? Date.now;
  const jobDelayMs = deps.jobDelayMs ?? 20;
  const jobs = new Map<string, StoredJob>();
  const summaries = new Map<string, StoredSummary>();
  const cards = new Map<string, StoredCard>();
  const reminders = new Map<string, boolean>();

  function requireOwner(accessToken: string | undefined) {
    return deps.identity.requireUser(accessToken).user;
  }

  function ownedSummary(userId: string, summaryId: string): StoredSummary {
    const summary = summaries.get(summaryId);
    if (!summary || summary.ownerId !== userId) {
      throw new StudyError('Özet bulunamadı', 404);
    }
    return summary;
  }

  async function finishJob(job: StoredJob, payload: {
    title: string;
    filename: string;
    mime: 'application/pdf' | 'text/plain';
    contentBase64?: string;
    text?: string;
  }) {
    await sleep(jobDelayMs);
    if (job.cancelRequested) {
      job.status = 'cancelled';
      return;
    }
    job.status = 'running';
    try {
      const bytes = payload.contentBase64 ? decodeBase64Bytes(payload.contentBase64) : undefined;
      const inspected = inspectLectureFile({
        filename: payload.filename,
        mime: payload.mime,
        ...(bytes ? { bytes } : {}),
        ...(payload.text ? { text: payload.text } : {}),
      });
      if (!inspected.ok) {
        job.status = 'failed';
        job.reason = inspected.reason;
        job.error = REJECT_MESSAGE[inspected.reason];
        return;
      }
      const summaryBody = await deps.cost.runPaidCall({
        userId: job.ownerId,
        actorPseudonym: pseudonymFor(job.ownerId),
        kind: 'model',
        amountUsd: 0,
        allowWhenPaidDisabled: true,
        execute: async () =>
          buildStudySummary({
            title: payload.title,
            text: inspected.text,
            pageCount: inspected.pageCount,
          }),
      });
      if (job.cancelRequested) {
        job.status = 'cancelled';
        return;
      }
      const summaryId = `sum-${job.id}`;
      summaries.set(summaryId, {
        ...summaryBody,
        id: summaryId,
        ownerId: job.ownerId,
        createdAt: now(),
      });
      for (const card of summaryBody.cards) {
        const id = `${summaryId}-${card.id}`;
        cards.set(id, {
          ...card,
          id,
          ownerId: job.ownerId,
          summaryId,
          intervalDays: 1,
          ease: 2.5,
          dueAt: now(),
        });
      }
      job.summaryId = summaryId;
      job.status = 'done';
    } catch (error) {
      job.status = 'failed';
      job.error = error instanceof PaidCallError ? error.message : 'Özet üretilemedi';
    }
  }

  return {
    startJob(accessToken: string | undefined, body: unknown) {
      const user = requireOwner(accessToken);
      const parsed = studyJobRequestSchema.parse(body);
      if (!parsed.contentBase64 && !parsed.text) {
        throw new StudyError('Dosya veya metin gerekli');
      }
      const id = `job-${now()}-${jobs.size + 1}`;
      const job: StoredJob = {
        id,
        ownerId: user.id,
        status: 'queued',
        cancelRequested: false,
      };
      jobs.set(id, job);
      void finishJob(job, {
        title: parsed.title ?? parsed.filename.replace(/\.[^.]+$/, ''),
        filename: parsed.filename,
        mime: parsed.mime,
        ...(parsed.contentBase64 ? { contentBase64: parsed.contentBase64 } : {}),
        ...(parsed.text ? { text: parsed.text } : {}),
      });
      return { schema_version: STUDY_SCHEMA_VERSION, id, status: job.status };
    },

    getJob(accessToken: string | undefined, jobId: string) {
      const user = requireOwner(accessToken);
      const job = jobs.get(jobId);
      if (!job || job.ownerId !== user.id) {
        throw new StudyError('İş bulunamadı', 404);
      }
      return {
        schema_version: STUDY_SCHEMA_VERSION,
        id: job.id,
        status: job.status,
        error: job.error,
        reason: job.reason,
        summaryId: job.summaryId,
      };
    },

    cancelJob(accessToken: string | undefined, jobId: string) {
      const user = requireOwner(accessToken);
      const job = jobs.get(jobId);
      if (!job || job.ownerId !== user.id) {
        throw new StudyError('İş bulunamadı', 404);
      }
      if (job.status === 'done' || job.status === 'failed') {
        throw new StudyError('Bitmiş iş iptal edilemez');
      }
      job.cancelRequested = true;
      if (job.status === 'queued') {
        job.status = 'cancelled';
      }
      return { schema_version: STUDY_SCHEMA_VERSION, id: job.id, status: job.status };
    },

    listSummaries(accessToken: string | undefined) {
      const user = requireOwner(accessToken);
      return {
        schema_version: STUDY_SCHEMA_VERSION,
        summaries: [...summaries.values()]
          .filter((item) => item.ownerId === user.id)
          .map((item) => publicSummary(item)),
      };
    },

    getSummary(accessToken: string | undefined, summaryId: string) {
      const user = requireOwner(accessToken);
      return publicSummary(ownedSummary(user.id, summaryId));
    },

    listCards(accessToken: string | undefined) {
      const user = requireOwner(accessToken);
      return {
        schema_version: STUDY_SCHEMA_VERSION,
        cards: [...cards.values()]
          .filter((item) => item.ownerId === user.id)
          .map((item) => publicCard(item)),
      };
    },

    reviewToday(accessToken: string | undefined) {
      const user = requireOwner(accessToken);
      const due = [...cards.values()].filter((item) => item.ownerId === user.id && isCardDue(item.dueAt, now()));
      return {
        schema_version: STUDY_SCHEMA_VERSION,
        dueCount: due.length,
        reminderEnabled: reminders.get(user.id) ?? true,
        cards: due.map((item) => publicCard(item)),
      };
    },

    setReminder(accessToken: string | undefined, body: unknown) {
      const user = requireOwner(accessToken);
      const parsed = studyReminderRequestSchema.parse(body);
      reminders.set(user.id, parsed.enabled);
      return { schema_version: STUDY_SCHEMA_VERSION, reminderEnabled: parsed.enabled };
    },

    reviewCard(accessToken: string | undefined, cardId: string, body: unknown) {
      const user = requireOwner(accessToken);
      const parsed = studyReviewRequestSchema.parse(body);
      const card = cards.get(cardId);
      if (!card || card.ownerId !== user.id) {
        throw new StudyError('Kart bulunamadı', 404);
      }
      const next = nextReviewState(card, parsed.remembered, now());
      card.intervalDays = next.intervalDays;
      card.ease = next.ease;
      card.dueAt = next.dueAt;
      return { schema_version: STUDY_SCHEMA_VERSION, card: publicCard(card) };
    },

    quiz(accessToken: string | undefined, body: unknown) {
      const user = requireOwner(accessToken);
      const parsed = studyQuizRequestSchema.parse(body);
      const generated = quizFromNoteAndMarkers({
        noteText: parsed.noteText,
        ...(parsed.sceneMarkers ? { sceneMarkers: parsed.sceneMarkers } : {}),
      });
      const stored = generated.map((card, index) => {
        const id = `quiz-${user.id}-${now()}-${index + 1}`;
        const row: StoredCard = {
          ...card,
          id,
          ownerId: user.id,
          summaryId: 'quiz',
          intervalDays: 1,
          ease: 2.5,
          dueAt: now(),
        };
        cards.set(id, row);
        return publicCard(row);
      });
      return {
        schema_version: STUDY_SCHEMA_VERSION,
        cards: stored,
        sceneNote:
          parsed.sceneMarkers && parsed.sceneMarkers.length > 0
            ? '3D sahne işaretleri eğitim kartına dönüştü; sahne görünümü sonraki fazdadır.'
            : undefined,
      };
    },

    explainTerm(accessToken: string | undefined, body: unknown) {
      requireOwner(accessToken);
      const parsed = studyTermRequestSchema.parse(body);
      return {
        schema_version: STUDY_SCHEMA_VERSION,
        ...explainStudyTerm(parsed.term, parsed.context),
      };
    },

    deleteByOwner(userId: string) {
      for (const [id, job] of jobs) {
        if (job.ownerId === userId) jobs.delete(id);
      }
      for (const [id, summary] of summaries) {
        if (summary.ownerId === userId) summaries.delete(id);
      }
      for (const [id, card] of cards) {
        if (card.ownerId === userId) cards.delete(id);
      }
      reminders.delete(userId);
    },
  };
}

export type StudyService = ReturnType<typeof createStudyService>;

function publicSummary(summary: StoredSummary) {
  return {
    schema_version: summary.schema_version,
    id: summary.id,
    title: summary.title,
    pageCount: summary.pageCount,
    examFocused: summary.examFocused,
    items: summary.items,
    cards: summary.cards,
    concepts: summary.concepts,
    educationWarning: summary.educationWarning,
  };
}

function publicCard(card: StoredCard) {
  return {
    id: card.id,
    format: card.format,
    prompt: card.prompt,
    answer: card.answer,
    page: card.page,
    dueAt: card.dueAt,
    intervalDays: card.intervalDays,
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
