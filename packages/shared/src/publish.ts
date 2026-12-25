import { z } from 'zod';
import { piiCategories } from './pii.ts';
import { moderationCategories } from './moderation.ts';

export const publishDecisionSchema = z.object({
  allowed: z.boolean(),
  visibility: z.enum(['private', 'public']),
  reasons: z.array(z.string()),
  piiCategories: z.array(z.enum(piiCategories)),
  moderationCategories: z.array(z.enum(moderationCategories)),
});

export type PublishDecision = z.infer<typeof publishDecisionSchema>;

export const PUBLISH_BLOCKED_MESSAGE =
  'İçerik yayın kapısından geçemedi. Kişisel veri, uygunsuz içerik veya lisans sorunu olabilir.';
