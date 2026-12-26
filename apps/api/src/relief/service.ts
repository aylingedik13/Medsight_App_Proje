import {
  RELIEF_DAILY_LIMIT,
  RELIEF_JOB_COST_USD,
  RELIEF_JOB_MAX_USD,
  RELIEF_SCHEMA_VERSION,
  buildReliefScene,
  canPresentRelief,
  inspectReliefInput,
  pdfTextHint,
  piiScanFailedClosed,
  reliefJobRequestSchema,
  scanTextForPii,
  type ReliefJobStatus,
  type ReliefRejectReason,
  type ReliefScene,
} from '@medsight/shared';
import type { CostService } from '../privacy/cost-service.ts';
import { PaidCallError } from '../privacy/cost-service.ts';
import type { FaceAdapter } from '../privacy/faces.ts';
import type { OcrAdapter } from '../privacy/ocr.ts';
import { pseudonymFor } from '../privacy/publish-gate.ts';
import type { IdentityService } from '../identity/service.ts';

export class ReliefError extends Error {
  readonly status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = 'ReliefError';
    this.status = status;
  }
}

type StoredJob = {
  id: string;
  ownerId: string;
  status: ReliefJobStatus;
  cancelRequested: boolean;
  createdAt: number;
  error?: string;
  reason?: ReliefRejectReason;
  scene?: ReliefScene;
};

const REJECT_MESSAGE: Record<ReliefRejectReason, string> = {
  too_large: 'Dosya çok büyük. En fazla 8 MB yükleyin.',
  unsupported: 'Yalnızca fotoğraf, görsel veya PDF/slayt alınır.',
  pii: 'Girdide kişisel veri kategorisi bulundu. Sahne üretilmedi.',
  face: 'İnsan yüzü içeren görsel reddedildi.',
  uncertain: 'PII denetimi belirsiz. Sahne üretilmedi.',
  low_confidence: 'Güven skoru düşük. Yaklaşık sahne sunulmadı.',
  quota: 'Günlük yaklaşık görselleştirme kotası doldu.',
  cost_cap: 'İş başı maliyet üst sınırı aşıldı.',
  timeout: 'İş zaman aşımına uğradı.',
  cancelled: 'İş iptal edildi.',
};

export function createReliefService(deps: {
  identity: IdentityService;
  cost: CostService;
  ocr: OcrAdapter;
  faces: FaceAdapter;
  now?: () => number;
  jobDelayMs?: number;
  jobTimeoutMs?: number;
  dailyLimit?: number;
  jobCostUsd?: number;
  jobMaxUsd?: number;
}) {
  const now = deps.now ?? Date.now;
  const jobDelayMs = deps.jobDelayMs ?? 20;
  const jobTimeoutMs = deps.jobTimeoutMs ?? 8_000;
  const dailyLimit = deps.dailyLimit ?? RELIEF_DAILY_LIMIT;
  const jobCostUsd = deps.jobCostUsd ?? RELIEF_JOB_COST_USD;
  const jobMaxUsd = deps.jobMaxUsd ?? RELIEF_JOB_MAX_USD;
  const jobs = new Map<string, StoredJob>();
  const daily = new Map<string, number>();

  function requireOwner(accessToken: string | undefined) {
    return deps.identity.requireUser(accessToken).user;
  }

  function dayKey(at: number): string {
    return new Date(at).toISOString().slice(0, 10);
  }

  function usedToday(userId: string): number {
    return daily.get(`${userId}:${dayKey(now())}`) ?? 0;
  }

  async function finishJob(
    job: StoredJob,
    payload: { filename: string; mime: string; contentBase64: string },
  ) {
    const started = now();
    await sleep(jobDelayMs);
    if (job.cancelRequested) {
      job.status = 'cancelled';
      job.reason = 'cancelled';
      job.error = REJECT_MESSAGE.cancelled;
      return;
    }
    if (now() - started >= jobTimeoutMs) {
      job.status = 'timeout';
      job.reason = 'timeout';
      job.error = REJECT_MESSAGE.timeout;
      return;
    }
    job.status = 'running';
    try {
      const inspected = inspectReliefInput(payload);
      if (!inspected.ok) {
        fail(job, inspected.reason);
        return;
      }

      let ocrText = '';
      let ocrFailed = false;
      let faces: number | 'failed' | 'uncertain' = 0;
      try {
        const ocr = await deps.cost.runPaidCall({
          userId: job.ownerId,
          actorPseudonym: pseudonymFor(job.ownerId),
          kind: 'ocr',
          amountUsd: 0,
          allowWhenPaidDisabled: true,
          execute: () => deps.ocr.read(inspected.bytes, inspected.mime),
        });
        ocrText = ocr.text;
        if (ocr.quality !== 'ok') {
          fail(job, 'uncertain');
          return;
        }
      } catch {
        ocrFailed = true;
      }
      if (inspected.mime.startsWith('image/')) {
        try {
          faces = await deps.faces.detect(inspected.bytes, inspected.mime);
        } catch {
          faces = 'failed';
        }
      }
      const text = inspected.mime === 'application/pdf' ? pdfTextHint(inspected.bytes) : '';
      const pii = piiScanFailedClosed({ text, ocrText, ocrFailed, faces });
      if (pii.blocked) {
        fail(job, pii.categories.includes('face') ? 'face' : pii.categories.includes('uncertain') || pii.categories.includes('ocr_failed') ? 'uncertain' : 'pii');
        return;
      }
      if (scanTextForPii(text).length > 0) {
        fail(job, 'pii');
        return;
      }
      if (!canPresentRelief(inspected.confidence, faces)) {
        fail(job, faces === 0 ? 'low_confidence' : 'face');
        return;
      }

      const scene = await deps.cost.runPaidCall({
        userId: job.ownerId,
        actorPseudonym: pseudonymFor(job.ownerId),
        kind: 'model',
        amountUsd: 0,
        allowWhenPaidDisabled: true,
        execute: async () =>
          buildReliefScene({
            bytes: inspected.bytes,
            width: inspected.width,
            height: inspected.height,
            ratio: inspected.ratio,
            confidence: inspected.confidence,
          }),
      });
      if (job.cancelRequested) {
        job.status = 'cancelled';
        job.reason = 'cancelled';
        job.error = REJECT_MESSAGE.cancelled;
        return;
      }
      if (now() - started >= jobTimeoutMs) {
        job.status = 'timeout';
        job.reason = 'timeout';
        job.error = REJECT_MESSAGE.timeout;
        return;
      }
      job.scene = scene;
      job.status = 'done';
    } catch (error) {
      job.status = 'failed';
      job.error = error instanceof PaidCallError ? error.message : 'Yaklaşık sahne üretilemedi';
    }
  }

  function fail(job: StoredJob, reason: ReliefRejectReason) {
    job.status = reason === 'timeout' ? 'timeout' : reason === 'cancelled' ? 'cancelled' : 'failed';
    job.reason = reason;
    job.error = REJECT_MESSAGE[reason];
  }

  return {
    startJob(accessToken: string | undefined, body: unknown) {
      const user = requireOwner(accessToken);
      const parsed = reliefJobRequestSchema.parse(body);
      if (jobCostUsd > jobMaxUsd) {
        throw new ReliefError(REJECT_MESSAGE.cost_cap, 402);
      }
      if (usedToday(user.id) >= dailyLimit) {
        throw new ReliefError(REJECT_MESSAGE.quota, 429);
      }
      const inspected = inspectReliefInput(parsed);
      if (!inspected.ok) {
        throw new ReliefError(REJECT_MESSAGE[inspected.reason], 400);
      }
      const id = `relief-${now()}-${jobs.size + 1}`;
      const job: StoredJob = {
        id,
        ownerId: user.id,
        status: 'queued',
        cancelRequested: false,
        createdAt: now(),
      };
      jobs.set(id, job);
      daily.set(`${user.id}:${dayKey(now())}`, usedToday(user.id) + 1);
      void finishJob(job, parsed);
      return {
        schema_version: RELIEF_SCHEMA_VERSION,
        id,
        status: job.status,
        estimatedUsd: jobCostUsd,
        maxUsd: jobMaxUsd,
      };
    },

    getJob(accessToken: string | undefined, jobId: string) {
      const user = requireOwner(accessToken);
      const job = jobs.get(jobId);
      if (!job || job.ownerId !== user.id) {
        throw new ReliefError('İş bulunamadı', 404);
      }
      return publicJob(job);
    },

    listJobs(accessToken: string | undefined) {
      const user = requireOwner(accessToken);
      return {
        schema_version: RELIEF_SCHEMA_VERSION,
        jobs: [...jobs.values()].filter((job) => job.ownerId === user.id).map((job) => publicJob(job)),
        remainingToday: Math.max(0, dailyLimit - usedToday(user.id)),
      };
    },

    cancelJob(accessToken: string | undefined, jobId: string) {
      const user = requireOwner(accessToken);
      const job = jobs.get(jobId);
      if (!job || job.ownerId !== user.id) {
        throw new ReliefError('İş bulunamadı', 404);
      }
      if (job.status === 'done' || job.status === 'failed' || job.status === 'timeout' || job.status === 'cancelled') {
        throw new ReliefError('Bitmiş iş iptal edilemez');
      }
      job.cancelRequested = true;
      if (job.status === 'queued') {
        job.status = 'cancelled';
        job.reason = 'cancelled';
        job.error = REJECT_MESSAGE.cancelled;
      }
      return { schema_version: RELIEF_SCHEMA_VERSION, id: job.id, status: job.status };
    },

    deleteByOwner(userId: string) {
      for (const [id, job] of jobs) {
        if (job.ownerId === userId) {
          jobs.delete(id);
        }
      }
    },
  };
}

function publicJob(job: StoredJob) {
  return {
    schema_version: RELIEF_SCHEMA_VERSION,
    id: job.id,
    status: job.status,
    error: job.error,
    reason: job.reason,
    scene: job.status === 'done' ? job.scene : undefined,
    anatomicalReference: false,
    labelTr: 'Yaklaşık görselleştirme',
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

export type ReliefService = ReturnType<typeof createReliefService>;
