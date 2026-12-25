import { z } from 'zod';
import { checkLicenseAndSource, normalizeLicense } from './license.ts';
import { piiScanFailedClosed, type PiiCategory } from './pii.ts';
import { scanModeration } from './moderation.ts';
import { schemaVersionSchema } from './schema-version.ts';
import {
  chunkText,
  containsUnsourcedClinicalDetail,
  findDuplicateRecord,
} from './rag.ts';
import { isDoiFormat, isPmidFormat, stripHiddenInstructions } from './sigi.ts';

export const CONTRIBUTION_CONSENT_TEXT =
  'Bu dosyayı paylaşma hakkım var, ortak havuzda kullanılmasına izin veriyorum';
export const CONTRIBUTION_DAILY_LIMIT = 3;
export const CONTRIBUTION_REPEAT_LIMIT_MESSAGE =
  'Aynı dosyayı tekrar tekrar öneremezsiniz. Lütfen daha sonra deneyin.';

export const extractionDecisions = ['öner', 'reddet', 'insan_incelemesi'] as const;
export type ExtractionDecision = (typeof extractionDecisions)[number];

export const contributionStatuses = [
  'karantina',
  'inceleme_bekliyor',
  'reddedildi',
  'onayli',
  'geri_cekildi',
] as const;
export type ContributionStatus = (typeof contributionStatuses)[number];

export const knowledgeCardSchema = z.object({
  metin: z.string().min(1),
  kaynak_parcasi: z.string().min(1),
});
export type KnowledgeCard = z.infer<typeof knowledgeCardSchema>;

export const extractionResultSchema = z.object({
  karar: z.enum(extractionDecisions),
  gerekce: z.string().min(1),
  bulunan_sorunlar: z.array(z.string().min(1)),
  bilgi_kartlari: z.array(knowledgeCardSchema),
});
export type ExtractionResult = z.infer<typeof extractionResultSchema>;

export const contributionProposeSchema = z.object({
  schema_version: schemaVersionSchema,
  personalFileId: z.string().min(1),
  consent: z.literal(true),
  consentText: z.literal(CONTRIBUTION_CONSENT_TEXT),
  sourceUrl: z.string().url(),
  license: z.string().trim().max(80).optional().default(''),
  doi: z.string().trim().min(1).optional(),
  pmid: z.string().trim().min(1).optional(),
  title: z.string().trim().min(1).max(300).optional(),
  branch: z.string().trim().min(1).max(80).optional(),
  level: z.enum(['temel', 'orta', 'ileri']).optional(),
  language: z.enum(['tr', 'en']).optional(),
  topic: z.string().trim().min(1).max(200).optional(),
});
export type ContributionProposeInput = z.infer<typeof contributionProposeSchema>;

export const contributionWithdrawSchema = z.object({
  schema_version: schemaVersionSchema,
  contributionId: z.string().min(1),
});
export type ContributionWithdrawInput = z.infer<typeof contributionWithdrawSchema>;

export const contributionProcessSchema = z.object({
  schema_version: schemaVersionSchema,
  contributionId: z.string().min(1).optional(),
});
export type ContributionProcessInput = z.infer<typeof contributionProcessSchema>;

export const contributionViewSchema = z.object({
  schema_version: schemaVersionSchema,
  id: z.string().min(1),
  personalFileId: z.string().min(1),
  title: z.string().min(1),
  status: z.enum(contributionStatuses),
  karar: z.enum(extractionDecisions).optional(),
  gerekce: z.string().optional(),
  bulunan_sorunlar: z.array(z.string().min(1)),
  bilgi_karti_sayisi: z.number().int().nonnegative(),
  poolRecordIds: z.array(z.string().min(1)),
});
export type ContributionView = z.infer<typeof contributionViewSchema>;

export type ExtractContributionInput = {
  title: string;
  text: string;
  sourceUrl: string;
  license: string;
  doi?: string | undefined;
  pmid?: string | undefined;
  topic?: string | undefined;
  branch?: string | undefined;
  level?: string | undefined;
  language?: string | undefined;
  sourceKind?: string | undefined;
  existing: Array<{ id: string; doi: string; pmid: string; url: string; title: string }>;
};

const copyrightPattern =
  /(all rights reserved|tüm hakları saklıdır|tum haklari saklidir|©|\bcopyright\b|ders kitabı|ders kitabi|\btextbook\b)/i;

export function looksCopyrightedMaterial(input: {
  title: string;
  text: string;
  license: string;
  sourceKind?: string | undefined;
}): boolean {
  const license = normalizeLicense(input.license);
  const open = checkLicenseAndSource({
    license: input.license,
    sourceUrl: 'https://example.edu/source',
    paidApp: true,
  }).allowed;
  if (copyrightPattern.test(`${input.title}\n${input.text}\n${input.license}`)) {
    return true;
  }
  if ((input.sourceKind === 'slayt' || input.sourceKind === 'pdf') && !open && !license) {
    return true;
  }
  return false;
}

function piiReason(categories: PiiCategory[]): string {
  return `Kişisel veri bulundu: ${categories.join(', ')}`;
}

export function extractContribution(input: ExtractContributionInput): ExtractionResult {
  const cleaned = stripHiddenInstructions(input.text);
  const problems: string[] = [];
  const haystack = `${input.title}\n${cleaned}`;

  const pii = piiScanFailedClosed({ text: haystack });
  if (pii.blocked) {
    return extractionResultSchema.parse({
      karar: 'reddet',
      gerekce: piiReason(pii.categories),
      bulunan_sorunlar: pii.categories.map((category) => `pii:${category}`),
      bilgi_kartlari: [],
    });
  }

  const moderation = scanModeration(haystack);
  if (moderation.blocked) {
    problems.push('Yasaklı veya uygunsuz içerik');
  }

  if (looksCopyrightedMaterial(input)) {
    problems.push('Telifli ders kitabı veya slayt');
  }

  const license = normalizeLicense(input.license);
  const licenseCheck = checkLicenseAndSource({
    license: input.license,
    sourceUrl: input.sourceUrl,
    paidApp: true,
  });
  if (!license) {
    problems.push('Lisans alanı boş');
  } else if (!licenseCheck.allowed) {
    problems.push(
      licenseCheck.reason === 'nc_license' ? 'NC lisans genel havuza alınmaz' : 'Lisans veya kaynak doğrulanamadı',
    );
  }

  if (!/^https:\/\//i.test(input.sourceUrl)) {
    problems.push('Kaynak bağlantısı https olmalıdır');
  }
  if (input.doi && !isDoiFormat(input.doi)) {
    problems.push('DOI biçimi geçersiz');
  }
  if (input.pmid && !isPmidFormat(input.pmid)) {
    problems.push('PMID biçimi geçersiz');
  }
  if (!input.doi && !input.pmid) {
    problems.push('Kaynak kimliği eksik');
  }

  const duplicateOf = findDuplicateRecord(input.existing, {
    doi: input.doi,
    pmid: input.pmid,
    sourceUrl: input.sourceUrl,
    title: input.title,
  });
  if (duplicateOf) {
    problems.push('Çift kayıt');
  }

  if (!input.topic?.trim()) problems.push('Konu eksik');
  if (!input.branch?.trim()) problems.push('Branş eksik');
  if (!input.level?.trim()) problems.push('Seviye eksik');
  if (!input.language?.trim()) problems.push('Dil eksik');

  if (containsUnsourcedClinicalDetail(cleaned) && !input.doi && !input.pmid) {
    problems.push('Kaynaksız klinik iddia');
  } else if (containsUnsourcedClinicalDetail(cleaned)) {
    problems.push('Klinik iddia insan incelemesi ister');
  }

  const hardReject =
    moderation.blocked ||
    looksCopyrightedMaterial(input) ||
    !license ||
    !licenseCheck.allowed ||
    !/^https:\/\//i.test(input.sourceUrl) ||
    Boolean(duplicateOf);

  if (hardReject) {
    return extractionResultSchema.parse({
      karar: 'reddet',
      gerekce: problems[0] ?? 'Katkı reddedildi',
      bulunan_sorunlar: problems,
      bilgi_kartlari: [],
    });
  }

  const uncertain =
    problems.length > 0 ||
    !cleaned.trim() ||
    containsUnsourcedClinicalDetail(cleaned);

  const cards = chunkText(cleaned).map((part) => ({
    metin: part,
    kaynak_parcasi: part,
  }));

  if (uncertain || cards.length === 0) {
    return extractionResultSchema.parse({
      karar: 'insan_incelemesi',
      gerekce: problems[0] ?? 'Ayıklama emin değil; insan incelemesi gerekir',
      bulunan_sorunlar: problems.length > 0 ? problems : ['Belirsiz kalite'],
      bilgi_kartlari: cards,
    });
  }

  return extractionResultSchema.parse({
    karar: 'öner',
    gerekce: 'Aday bilgi kartları hazır; otomatik onay yok',
    bulunan_sorunlar: [],
    bilgi_kartlari: cards,
  });
}

export function extractionContainsIdentity(result: ExtractionResult, needles: string[]): boolean {
  const blob = JSON.stringify(result).toLocaleLowerCase('tr');
  return needles.some((needle) => needle.trim() && blob.includes(needle.trim().toLocaleLowerCase('tr')));
}
