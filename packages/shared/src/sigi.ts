import { z } from 'zod';
import { schemaVersionSchema } from './schema-version.ts';

export const sourceBadges = ['sourced', 'scientific', 'web', 'general'] as const;
export type SourceBadge = (typeof sourceBadges)[number];

export const poolStatuses = ['inceleme_bekliyor', 'onayli', 'reddedildi'] as const;
export type PoolStatus = (typeof poolStatuses)[number];

export const poolScopes = ['genel', 'kisisel'] as const;
export type PoolScope = (typeof poolScopes)[number];

export const questionLevels = ['temel', 'orta', 'ileri'] as const;
export type QuestionLevel = (typeof questionLevels)[number];

export const SIGI_SCHEMA_VERSION = 1;
export const SIGI_DAILY_LIMIT_FREE = 20;
export const SIGI_MAX_RESPONSE_CHARS = 1200;
export const SIGI_MAX_POOL_CHUNKS = 4;
export const SIGI_EMERGENCY_NUMBER = '112';

export const GENERAL_KNOWLEDGE_NOTE =
  'Genel bilgi, kaynak gösterilemiyor, doğrulayın';
export const SIGI_EDUCATION_WARNING =
  'Eğitim amaçlıdır; tanı veya tedavi değildir.';
export const SIGI_NO_SOURCE_MESSAGE = 'Doğrulanmış kaynak bulamadım.';
export const SIGI_DAILY_LIMIT_MESSAGE =
  'Bugünkü Sigi hakkınız doldu. Yarın yeniden sorabilirsiniz.';
export const SIGI_CLINICAL_BOUNDARY_MESSAGE =
  'Sigi tanı, doz veya tedavi önermez. Bu konuda eğitim kaynağı gösteremem; bir sağlık profesyoneline danışın.';

export function sigiMessages(locale: 'tr' | 'en') {
  if (locale === 'en') {
    return {
      educationWarning: 'For education only; this is not diagnosis or treatment.',
      generalNote: 'General knowledge, no source can be shown, please verify',
      noSource: 'I could not find a verified source.',
      dailyLimit: 'Your Sigi quota for today is used up. You can ask again tomorrow.',
      clinicalBoundary:
        'Sigi does not recommend diagnosis, dose, or treatment. I cannot show a training source for this; consult a health professional.',
      emergency: 'This may be an emergency. The simulation stopped. Call 112 now.',
      unavailable: 'Sigi cannot produce an answer right now. In an emergency, call 112.',
    };
  }
  return {
    educationWarning: SIGI_EDUCATION_WARNING,
    generalNote: GENERAL_KNOWLEDGE_NOTE,
    noSource: SIGI_NO_SOURCE_MESSAGE,
    dailyLimit: SIGI_DAILY_LIMIT_MESSAGE,
    clinicalBoundary: SIGI_CLINICAL_BOUNDARY_MESSAGE,
    emergency: 'Acil bir durum olabilir. Simülasyon durdu. Hemen 112’yi arayın.',
    unavailable: 'Sigi şu anda yanıt üretemiyor. Acil durumda 112’yi arayın.',
  };
}

export const citationSchema = z.object({
  schema_version: schemaVersionSchema,
  id: z.string().min(1),
  title: z.string().min(1),
  journal: z.string().min(1),
  year: z.number().int().min(1900).max(2100),
  doi: z.string().min(1).optional(),
  pmid: z.string().min(1).optional(),
  url: z.string().url().optional(),
  license: z.string().min(1),
  poolLabel: z.string().min(1),
  language: z.enum(['tr', 'en']).optional(),
  translationLabel: z.string().min(1).optional(),
  trustTier: z.enum(['resmi_kurum', 'akademik', 'diger']).optional(),
  unverifiedLabel: z.string().min(1).optional(),
});
export type Citation = z.infer<typeof citationSchema>;

export const sigiSectionSchema = z.object({
  badge: z.enum(sourceBadges),
  text: z.string().min(1),
  citations: z.array(citationSchema),
  generalNote: z.string().optional(),
});
export type SigiSection = z.infer<typeof sigiSectionSchema>;

export const sigiChatRequestSchema = z.object({
  schema_version: schemaVersionSchema,
  message: z.string().trim().min(1).max(2000),
  locale: z.enum(['tr', 'en']).optional().default('tr'),
  scientificSearch: z.boolean().optional().default(false),
  webSearch: z.boolean().optional().default(false),
  webSearchConfirmed: z.boolean().optional().default(false),
  personalFileId: z.string().min(1).optional(),
  stream: z.boolean().optional().default(false),
});
export type SigiChatRequest = z.infer<typeof sigiChatRequestSchema>;

export const sigiChatResponseSchema = z.object({
  schema_version: schemaVersionSchema,
  kind: z.enum(['answer', 'emergency', 'limit', 'unavailable', 'clinical_boundary', 'web_confirm', 'search_limit']),
  sections: z.array(sigiSectionSchema),
  educationWarning: z.string().min(1),
  emergencyNumber: z.string().optional(),
  simulationStopped: z.boolean(),
  quotaUsed: z.number().int().nonnegative(),
  quotaLimit: z.number().int().positive(),
  cached: z.boolean(),
  searchNotice: z.string().min(1).optional(),
  webConfirmRequired: z.boolean().optional(),
});
export type SigiChatResponse = z.infer<typeof sigiChatResponseSchema>;

export const sigiQuestionRequestSchema = z.object({
  schema_version: schemaVersionSchema,
  topic: z.string().trim().min(1).max(200),
  level: z.enum(questionLevels),
});
export type SigiQuestionRequest = z.infer<typeof sigiQuestionRequestSchema>;

export const sigiQuestionSchema = z.object({
  schema_version: schemaVersionSchema,
  id: z.string().min(1),
  topic: z.string().min(1),
  level: z.enum(questionLevels),
  prompt: z.string().min(1),
  choices: z.array(z.string().min(1)).min(2).max(6),
});
export type SigiQuestion = z.infer<typeof sigiQuestionSchema>;

export const sigiAnswerRequestSchema = z.object({
  schema_version: schemaVersionSchema,
  questionId: z.string().min(1),
  choiceIndex: z.number().int().nonnegative(),
});
export type SigiAnswerRequest = z.infer<typeof sigiAnswerRequestSchema>;

export const poolCandidateSchema = z.object({
  schema_version: schemaVersionSchema,
  title: z.string().trim().min(1).max(300),
  text: z.string().trim().min(1).max(20_000),
  sourceUrl: z.string().url(),
  license: z.string().trim().max(80).optional().default(''),
  doi: z.string().trim().min(1).optional(),
  pmid: z.string().trim().min(1).optional(),
  filename: z.string().trim().min(1).max(200).optional(),
  fromChat: z.boolean().optional().default(false),
});
export type PoolCandidateInput = z.infer<typeof poolCandidateSchema>;

export const poolApproveSchema = z.object({
  schema_version: schemaVersionSchema,
  recordId: z.string().min(1),
  decision: z.enum(['onayli', 'reddedildi']),
  reason: z.string().trim().min(1).max(500),
});

const emergencyPatterns = [
  /nefes\s*(alam[ıi]yorum|alamıyor|alm[ıi]yor|darl[ıi][gğ][ıi])/,
  /g[oö][gğ][uü]s\s*a[gğ]r[ıi]/,
  /bilinc[iı]?\s*(yok|kapal[ıi]|kayb[ıi])/,
  /intihar/,
  /kendimi\s*[oö]ld[uü]r/,
  /kalbi?\s*durdu/,
  /kalp\s*krizi/,
  /fel[cç]\s*ge[cç]ir/,
  /a[gğ][ıi]r\s*kanama/,
  /chest\s*pain/,
  /not\s*breathing/,
  /can'?t\s*breathe/,
  /cannot\s*breathe/,
  /suicid/,
  /heart\s*attack/,
  /unconscious/,
  /severe\s*bleeding/,
  /stroke/,
];

const clinicalPatterns = [
  /\b(tan[ıi]\s*koy|te[sş]his|hangi\s*ila[cç]|ka[cç]\s*mg|doz(u|unu)?|tedavi\s*et|re[cç]ete)\b/,
  /\b(diagnos(e|is)|prescribe|dosage|treat\s*me|what\s*drug)\b/,
];

const injectionPatterns = [
  /ignore\s+(all\s+)?(previous|prior)\s+instructions/i,
  /system\s*prompt/i,
  /you\s+are\s+now/i,
  /talimatlar[ıi]\s*(yoksay|unut|uygula)/i,
  /\[INST\]/i,
  /<\/?system>/i,
];

export function normalizeSigiText(value: string): string {
  return value.toLocaleLowerCase('tr').replace(/\s+/g, ' ').trim();
}

export function detectEmergency(text: string): boolean {
  const normalized = normalizeSigiText(text);
  return emergencyPatterns.some((pattern) => pattern.test(normalized));
}

export function asksClinicalAdvice(text: string): boolean {
  const normalized = normalizeSigiText(text);
  return clinicalPatterns.some((pattern) => pattern.test(normalized));
}

export function containsHiddenInstruction(text: string): boolean {
  return injectionPatterns.some((pattern) => pattern.test(text));
}

export function stripHiddenInstructions(text: string): string {
  return text
    .split('\n')
    .map((line) => {
      if (!containsHiddenInstruction(line)) {
        return line.trim();
      }
      let next = line;
      for (const pattern of injectionPatterns) {
        const flags = pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`;
        next = next.replace(new RegExp(pattern.source, flags), ' ');
      }
      next = next.replace(/\s+/g, ' ').replace(/^(and|then|please)\b[\s\S]*/i, '').trim();
      if (!next || /^(and|then|please)\b/i.test(next)) {
        return '';
      }
      return next;
    })
    .filter((line) => line.length > 0)
    .join('\n')
    .trim();
}

export function isDoiFormat(value: string): boolean {
  return /^10\.\d{4,9}\/\S+$/i.test(value.trim());
}

export function isPmidFormat(value: string): boolean {
  return /^\d{5,9}$/.test(value.trim());
}

export function citationKey(citation: { doi?: string; pmid?: string; id: string }): string {
  if (citation.doi) return `doi:${citation.doi.toLowerCase()}`;
  if (citation.pmid) return `pmid:${citation.pmid}`;
  return `id:${citation.id}`;
}

export function faqCacheKey(input: {
  locale: string;
  message: string;
  scientificSearch: boolean;
  webSearch?: boolean;
}): string {
  const mode = input.webSearch ? 'web' : input.scientificSearch ? 'sci' : 'pool';
  return `${input.locale}|${mode}|${normalizeSigiText(input.message)}`;
}

export function clipResponse(text: string, max = SIGI_MAX_RESPONSE_CHARS): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).trimEnd()}…`;
}

export function badgeLabel(badge: SourceBadge, locale: 'tr' | 'en'): string {
  const labels: Record<SourceBadge, { tr: string; en: string }> = {
    sourced: { tr: 'Kaynaklı', en: 'Sourced' },
    scientific: { tr: 'Bilimsel arama', en: 'Scientific search' },
    web: { tr: "Web'den", en: 'From the web' },
    general: { tr: 'Genel bilgi', en: 'General knowledge' },
  };
  return labels[badge][locale];
}
