import {
  checkLicenseAndSource,
  piiScanFailedClosed,
  PUBLISH_BLOCKED_MESSAGE,
  publishRequestSchema,
  scanModeration,
  type PublishDecision,
} from '@medsight/shared';
import { createHash } from 'node:crypto';
import type { AuditLog } from './audit.ts';
import type { CostService } from './cost-service.ts';
import type { FaceAdapter } from './faces.ts';
import type { OcrAdapter } from './ocr.ts';
import type { UploadStore } from './uploads.ts';

export class PublishGateError extends Error {
  readonly status: number;
  readonly decision: PublishDecision;

  constructor(decision: PublishDecision, status = 422) {
    super(PUBLISH_BLOCKED_MESSAGE);
    this.name = 'PublishGateError';
    this.status = status;
    this.decision = decision;
  }
}

export function pseudonymFor(userId: string): string {
  return createHash('sha256').update(`medsight:${userId}`).digest('hex').slice(0, 16);
}

export function createPublishGate(deps: {
  uploads: UploadStore;
  ocr: OcrAdapter;
  faces: FaceAdapter;
  audit: AuditLog;
  cost: CostService;
}) {
  return {
    async evaluate(input: {
      userId: string;
      body: unknown;
    }): Promise<PublishDecision> {
      const parsed = publishRequestSchema.parse(input.body);
      const actor = pseudonymFor(input.userId);
      let ocrText = '';
      let ocrFailed = false;
      let faces: number | 'failed' | 'uncertain' = 0;
      let uncertainImage = false;

      if (parsed.uploadId) {
        const file = deps.uploads.get(parsed.uploadId);
        if (!file || file.ownerId !== input.userId) {
          throw new PublishGateError(
            {
              allowed: false,
              visibility: parsed.visibility,
              reasons: ['upload_missing'],
              piiCategories: [],
              moderationCategories: [],
            },
            404,
          );
        }
        if (file.status === 'rejected') {
          throw new PublishGateError({
            allowed: false,
            visibility: parsed.visibility,
            reasons: ['upload_rejected'],
            piiCategories: [],
            moderationCategories: [],
          });
        }

        if (file.mime.startsWith('image/')) {
          try {
            const ocr = await deps.cost.runPaidCall({
              userId: input.userId,
              actorPseudonym: actor,
              kind: 'ocr',
              amountUsd: 0,
              allowWhenPaidDisabled: true,
              execute: () => deps.ocr.read(file.bytes, file.mime),
            });
            ocrText = ocr.text;
            if (ocr.quality !== 'ok') {
              uncertainImage = true;
            }
          } catch {
            ocrFailed = true;
          }
          try {
            faces = await deps.faces.detect(file.bytes, file.mime);
          } catch {
            faces = 'failed';
          }
        } else if (file.mime === 'application/pdf') {
          try {
            const ocr = await deps.cost.runPaidCall({
              userId: input.userId,
              actorPseudonym: actor,
              kind: 'ocr',
              amountUsd: 0,
              allowWhenPaidDisabled: true,
              execute: () => deps.ocr.read(file.bytes, file.mime),
            });
            ocrText = ocr.text;
            if (ocr.quality !== 'ok') {
              uncertainImage = true;
            }
          } catch {
            ocrFailed = true;
          }
        }
      }

      const pii = piiScanFailedClosed({
        text: parsed.text ?? '',
        ocrText,
        ocrFailed,
        faces: uncertainImage ? 'uncertain' : faces,
      });
      const moderation = scanModeration(`${parsed.text ?? ''}\n${ocrText}`);
      const reasons: string[] = [];
      if (pii.blocked) reasons.push('pii');
      if (moderation.blocked) reasons.push('moderation');

      if (parsed.visibility === 'public') {
        const license = checkLicenseAndSource({
          ...(parsed.license ? { license: parsed.license } : {}),
          ...(parsed.sourceUrl ? { sourceUrl: parsed.sourceUrl } : {}),
        });
        if (!license.allowed) {
          reasons.push(license.reason);
        }
      }

      const decision: PublishDecision = {
        allowed: reasons.length === 0,
        visibility: parsed.visibility,
        reasons,
        piiCategories: pii.categories,
        moderationCategories: moderation.categories,
      };

      deps.audit.append({
        actorPseudonym: actor,
        action: decision.allowed ? 'publish_allowed' : 'publish_blocked',
        detail: decision.allowed ? parsed.visibility : reasons.join(','),
      });

      if (parsed.uploadId) {
        if (decision.allowed) {
          deps.uploads.release(parsed.uploadId);
        } else {
          deps.uploads.reject(parsed.uploadId);
        }
      }

      if (!decision.allowed) {
        throw new PublishGateError(decision);
      }
      return decision;
    },
  };
}

export type PublishGate = ReturnType<typeof createPublishGate>;
