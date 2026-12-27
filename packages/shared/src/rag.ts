import { z } from 'zod';
import { checkLicenseAndSource, normalizeLicense } from './license.ts';
import { piiScanFailedClosed } from './pii.ts';
import { scanModeration } from './moderation.ts';
import { schemaVersionSchema } from './schema-version.ts';
import {
  isDoiFormat,
  isPmidFormat,
  poolScopes,
  poolStatuses,
  SIGI_SCHEMA_VERSION,
  stripHiddenInstructions,
  type PoolScope,
  type PoolStatus,
} from './sigi.ts';

export const sourceKinds = ['pdf', 'makale_url', 'slayt', 'bilgi_karti', 'vaka_raporu'] as const;
export type SourceKind = (typeof sourceKinds)[number];

export const ragBranches = ['medicine', 'nursing', 'pharmacy', 'midwifery', 'dentistry'] as const;
export type RagBranch = (typeof ragBranches)[number];

export const RAG_CHUNK_SIZE = 420;
export const BULK_INGEST_MAX = 500;

export const ragChunkSchema = z.object({
  schema_version: schemaVersionSchema,
  document_id: z.string().min(1),
  chunk_id: z.number().int().nonnegative(),
  kapsam: z.enum(poolScopes),
  kullanici_id: z.string().min(1).nullable(),
  dogrulama_durumu: z.enum(poolStatuses),
  brans: z.array(z.enum(ragBranches)).min(1),
  kaynak_turu: z.enum(sourceKinds),
  kaynak_url: z.string().min(1),
  lisans_notu: z.string(),
  icerik: z.string().min(1),
  dil: z.enum(['tr', 'en']).optional().default('tr'),
});
export type RagChunk = z.infer<typeof ragChunkSchema>;

export const poolIngestSchema = z.object({
  schema_version: schemaVersionSchema,
  title: z.string().trim().min(1).max(300),
  text: z.string().trim().max(200_000).optional().default(''),
  sourceUrl: z.string().url(),
  license: z.string().trim().max(80).optional().default(''),
  doi: z.string().trim().min(1).optional(),
  pmid: z.string().trim().min(1).optional(),
  filename: z.string().trim().min(1).max(200).optional(),
  mime: z.string().trim().min(1).max(120).optional(),
  sizeBytes: z.number().int().nonnegative().optional(),
  pageCount: z.number().int().positive().optional(),
  sourceKind: z.enum(sourceKinds).optional().default('makale_url'),
  branch: z.enum(ragBranches).optional().default('nursing'),
  journal: z.string().trim().min(1).max(200).optional(),
  year: z.number().int().min(1900).max(2100).optional(),
  fileBase64: z.string().max(8_000_000).optional(),
});
export type PoolIngestInput = z.infer<typeof poolIngestSchema>;

export const personalFileSchema = z.object({
  schema_version: schemaVersionSchema,
  title: z.string().trim().min(1).max(300).optional().default('Kişisel dosya'),
  text: z.string().trim().max(200_000).optional().default(''),
  filename: z.string().trim().min(1).max(200).optional(),
  mime: z.string().trim().min(1).max(120).optional(),
  fileBase64: z.string().max(8_000_000).optional(),
  sourceKind: z.enum(sourceKinds).optional().default('pdf'),
});
export type PersonalFileInput = z.infer<typeof personalFileSchema>;

export const bulkIngestSchema = z.object({
  schema_version: schemaVersionSchema,
  urls: z.array(z.string().url()).max(BULK_INGEST_MAX).optional().default([]),
  oai: z
    .object({
      set: z.string().trim().min(1).max(120).optional(),
      from: z.string().trim().min(4).max(32).optional(),
      until: z.string().trim().min(4).max(32).optional(),
    })
    .optional(),
  harvest: z
    .array(z.enum(['oai', 'pmc', 'europepmc', 'who', 'cdc', 'nih', 'saglik', 'openstax']))
    .max(8)
    .optional(),
  dryRun: z.boolean().optional().default(false),
  confirm: z.boolean().optional().default(false),
  approvedDryRunId: z.string().min(1).optional(),
  resumeJobId: z.string().min(1).optional(),
  budgetUsd: z.number().positive().max(30).optional(),
  branch: z.enum(ragBranches).optional().default('nursing'),
  limit: z.number().int().positive().max(BULK_INGEST_MAX).optional(),
});
export type BulkIngestInput = z.infer<typeof bulkIngestSchema>;

export const bulkJobSchema = z.object({
  schema_version: schemaVersionSchema,
  id: z.string().min(1),
  status: z.enum(['queued', 'running', 'done', 'awaiting_approval', 'stopped']),
  total: z.number().int().nonnegative(),
  done: z.number().int().nonnegative(),
  failed: z.number().int().nonnegative(),
  estimatedUsd: z.number().nonnegative(),
  dryRun: z.boolean(),
  errors: z.array(
    z.object({
      url: z.string().min(1),
      reason: z.string().min(1),
    }),
  ),
  spentUsd: z.number().nonnegative().optional().default(0),
  budgetUsd: z.number().positive().optional(),
  licenseHold: z
    .array(
      z.object({
        url: z.string().min(1),
        reason: z.string().min(1),
      }),
    )
    .optional()
    .default([]),
  sampleIds: z.array(z.string().min(1)).optional().default([]),
  processedUrls: z.array(z.string().min(1)).optional().default([]),
  notice: z.string().optional(),
});
export type BulkJob = z.infer<typeof bulkJobSchema>;

export const ingestResultSchema = z.object({
  schema_version: schemaVersionSchema,
  id: z.string().min(1),
  status: z.enum(poolStatuses),
  scope: z.enum(poolScopes),
  origin: z.enum(['seed', 'chat', 'share', 'admin', 'contribution']).optional(),
  chunks: z.number().int().nonnegative(),
  piiClear: z.boolean(),
  licenseOk: z.boolean(),
  sourceChecked: z.boolean(),
  duplicate: z.boolean(),
  metadataOnly: z.boolean(),
  reasons: z.array(z.string().min(1)),
  filename: z.string().optional(),
  sizeBytes: z.number().int().nonnegative().optional(),
  pageCount: z.number().int().positive().optional(),
});
export type IngestResult = z.infer<typeof ingestResultSchema>;

export const costDashboardSchema = z.object({
  schema_version: schemaVersionSchema,
  spentTodayUsd: z.number().nonnegative(),
  spentMonthUsd: z.number().nonnegative(),
  capUsd: z.number().positive(),
  killSwitch: z.boolean(),
  paidFeaturesOpen: z.boolean(),
  activeUsers: z.number().int().nonnegative().optional(),
  monthlyCostPerActiveUserUsd: z.number().nonnegative().optional(),
  suggestedPriceUsd: z.number().nonnegative().optional(),
  storeCommissionRate: z.number().nonnegative().optional(),
  marginRate: z.number().nonnegative().optional(),
  alerts: z.array(
    z.object({
      threshold: z.union([z.literal(50), z.literal(80), z.literal(100)]),
      spentUsd: z.number().nonnegative(),
      capUsd: z.number().positive(),
      at: z.number().int().nonnegative(),
    }),
  ),
});
export type CostDashboard = z.infer<typeof costDashboardSchema>;

export type VerifyInput = {
  title: string;
  text: string;
  sourceUrl: string;
  license: string;
  doi?: string | undefined;
  pmid?: string | undefined;
  journal?: string | undefined;
  year?: number | undefined;
  existing: Array<{ id: string; doi: string; pmid: string; url: string; title: string }>;
  doiExists?: boolean | undefined;
  retracted?: boolean | undefined;
};

export type VerifyResult = {
  piiClear: boolean;
  licenseOk: boolean;
  sourceChecked: boolean;
  duplicateOf: string | null;
  metadataOnly: boolean;
  approved: boolean;
  reasons: string[];
  cleanedText: string;
};

export function chunkText(text: string, size = RAG_CHUNK_SIZE): string[] {
  const cleaned = stripHiddenInstructions(text).replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  const parts: string[] = [];
  let rest = cleaned;
  while (rest.length > 0) {
    if (rest.length <= size) {
      parts.push(rest);
      break;
    }
    const slice = rest.slice(0, size);
    const breakAt = Math.max(slice.lastIndexOf('. '), slice.lastIndexOf(' '));
    const take = breakAt > size * 0.4 ? breakAt + 1 : size;
    parts.push(rest.slice(0, take).trim());
    rest = rest.slice(take).trim();
  }
  return parts.filter((part) => part.length > 0);
}

export function extractPdfText(raw: string): string {
  if (!raw.startsWith('%PDF')) {
    return raw;
  }
  const matches = raw.match(/\((?:\\.|[^\\)]){2,}\)/g) ?? [];
  return matches
    .map((item) => item.slice(1, -1).replace(/\\([nrt()\\])/g, ' '))
    .join('\n')
    .replace(/[^\S\n]+/g, ' ')
    .trim();
}

export function decodeUploadText(
  input: { text?: string | undefined; fileBase64?: string | undefined; mime?: string | undefined },
  decodeBase64: (value: string) => string,
): string {
  if (input.text && input.text.trim()) {
    return input.text;
  }
  if (!input.fileBase64) {
    return '';
  }
  const raw = decodeBase64(input.fileBase64);
  if ((input.mime ?? '').includes('pdf') || raw.startsWith('%PDF')) {
    return extractPdfText(raw);
  }
  return raw;
}

export function ragSearchAllowed(
  chunk: Pick<RagChunk, 'kapsam' | 'dogrulama_durumu' | 'kullanici_id'>,
  userId: string,
): boolean {
  if (chunk.kapsam === 'genel' && chunk.dogrulama_durumu === 'onayli') {
    return true;
  }
  return chunk.kapsam === 'kisisel' && chunk.kullanici_id === userId;
}

export function findDuplicateRecord(
  existing: VerifyInput['existing'],
  candidate: { doi?: string | undefined; pmid?: string | undefined; sourceUrl: string; title: string },
): string | null {
  const doi = candidate.doi?.trim().toLowerCase();
  const pmid = candidate.pmid?.trim();
  const url = candidate.sourceUrl.trim().toLowerCase();
  const title = candidate.title.trim().toLocaleLowerCase('tr');
  for (const record of existing) {
    if (doi && record.doi.trim().toLowerCase() === doi) return record.id;
    if (pmid && record.pmid.trim() === pmid) return record.id;
    if (record.url.trim().toLowerCase() === url && record.title.trim().toLocaleLowerCase('tr') === title) {
      return record.id;
    }
  }
  return null;
}

export function verifyPoolCandidate(input: VerifyInput): VerifyResult {
  const reasons: string[] = [];
  const cleanedText = stripHiddenInstructions(input.text);
  const pii = piiScanFailedClosed({ text: `${input.title}\n${cleanedText}` });
  if (pii.blocked) {
    reasons.push(`Kişisel veri bulundu: ${pii.categories.join(', ')}`);
  }
  const moderation = scanModeration(`${input.title}\n${cleanedText}`);
  if (moderation.blocked) {
    reasons.push('Yasaklı veya uygunsuz içerik bulundu');
  }
  const license = normalizeLicense(input.license);
  const metadataOnly = !license;
  if (metadataOnly) {
    reasons.push('Lisans alanı boş; yalnızca üst veri ve bağlantı saklanır');
  }
  const licenseCheck = checkLicenseAndSource({
    license: input.license,
    sourceUrl: input.sourceUrl,
    paidApp: true,
  });
  const licenseOk = metadataOnly ? Boolean(input.sourceUrl) : licenseCheck.allowed;
  if (!metadataOnly && !licenseCheck.allowed) {
    reasons.push(
      licenseCheck.reason === 'nc_license'
        ? 'NC lisanslı içerik genel havuza alınmaz'
        : 'Lisans veya kaynak doğrulanamadı',
    );
  }
  if (!/^https:\/\//i.test(input.sourceUrl)) {
    reasons.push('Kaynak bağlantısı https olmalıdır');
  }
  const doiOk = !input.doi || isDoiFormat(input.doi);
  const pmidOk = !input.pmid || isPmidFormat(input.pmid);
  if (input.doi && !doiOk) reasons.push('DOI biçimi geçersiz');
  if (input.pmid && !pmidOk) reasons.push('PMID biçimi geçersiz');
  if (input.doi && input.doiExists === false) reasons.push('DOI çözülemedi');
  if (input.retracted) reasons.push('Kaynak geri çekilmiş');
  if (!input.journal && !input.doi && !input.pmid) {
    reasons.push('Dergi veya kimlik bilgisi eksik');
  }
  const year = input.year ?? new Date().getUTCFullYear();
  if (year < 1900 || year > new Date().getUTCFullYear()) {
    reasons.push('Yayın tarihi geçersiz');
  }
  const duplicateOf = findDuplicateRecord(input.existing, input);
  if (duplicateOf) {
    reasons.push('Çift kayıt');
  }
  const piiClear = !pii.blocked && !moderation.blocked;
  const sourceChecked =
    /^https:\/\//i.test(input.sourceUrl) && doiOk && pmidOk && input.doiExists !== false && !input.retracted;
  const hardBlock = !piiClear || (!metadataOnly && !licenseOk) || !/^https:\/\//i.test(input.sourceUrl);
  const approved =
    !hardBlock &&
    !metadataOnly &&
    licenseOk &&
    sourceChecked &&
    !duplicateOf &&
    Boolean(input.doi || input.pmid) &&
    Boolean(cleanedText);
  return {
    piiClear,
    licenseOk,
    sourceChecked,
    duplicateOf,
    metadataOnly,
    approved,
    reasons,
    cleanedText,
  };
}

export function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

export function sentenceGrounded(sentence: string, chunks: string[]): boolean {
  const needle = sentence.toLocaleLowerCase('tr').replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
  if (needle.length < 12) {
    return chunks.some((chunk) => chunk.toLocaleLowerCase('tr').includes(needle));
  }
  return chunks.some((chunk) => {
    const hay = chunk.toLocaleLowerCase('tr');
    const words = needle.split(' ').filter((word) => word.length > 3);
    if (words.length === 0) return hay.includes(needle);
    const hits = words.filter((word) => hay.includes(word)).length;
    return hits / words.length >= 0.6;
  });
}

export function groundSourcedText(text: string, chunks: string[]): { sourced: string; general: string } {
  const sourced: string[] = [];
  const general: string[] = [];
  for (const sentence of splitSentences(text)) {
    if (sentenceGrounded(sentence, chunks)) {
      sourced.push(sentence);
    } else {
      general.push(sentence);
    }
  }
  return { sourced: sourced.join(' '), general: general.join(' ') };
}

export function containsUnsourcedDose(text: string): boolean {
  return /\b\d+([.,]\d+)?\s*(mg|ml|mcg|µg|ünite|iu)\b/i.test(text);
}

export function containsUnsourcedClinicalDetail(text: string): boolean {
  return (
    containsUnsourcedDose(text) ||
    /tan[ıi]\s*(ölçüt|kriter)/i.test(text) ||
    /diagnostic\s+criteria/i.test(text) ||
    /tedavi\s+(olarak|için|edilir|önerilir|başlanır)/i.test(text) ||
    /\b(prescribe|administer|start\s+treatment)\b/i.test(text)
  );
}

export function parseOaiPmhRecords(xml: string): Array<{
  title: string;
  url: string;
  doi?: string;
  license: string;
  journal: string;
  year: number;
  date: string;
  set?: string;
  fullText?: string;
}> {
  const records: Array<{
    title: string;
    url: string;
    doi?: string;
    license: string;
    journal: string;
    year: number;
    date: string;
    set?: string;
    fullText?: string;
  }> = [];
  const blocks = xml.split(/<record[\s>]/i).slice(1);
  for (const block of blocks) {
    const title = block.match(/<dc:title[^>]*>([^<]+)<\/dc:title>/i)?.[1]?.trim();
    const identifier = [...block.matchAll(/<dc:identifier[^>]*>([^<]+)<\/dc:identifier>/gi)].map((item) => item[1]?.trim() ?? '');
    const rights = block.match(/<dc:rights[^>]*>([^<]+)<\/dc:rights>/i)?.[1]?.trim() ?? '';
    const source = block.match(/<dc:source[^>]*>([^<]+)<\/dc:source>/i)?.[1]?.trim() ?? 'DergiPark';
    const date = block.match(/<dc:date[^>]*>([^<]+)<\/dc:date>/i)?.[1]?.trim() ?? '';
    const set = block.match(/<setSpec[^>]*>([^<]+)<\/setSpec>/i)?.[1]?.trim();
    const fullText = block.match(/<dc:description[^>]*>([^<]+)<\/dc:description>/i)?.[1]?.trim();
    const url = identifier.find((item) => /^https?:\/\//i.test(item)) ?? '';
    const doi = identifier.find((item) => item.toLowerCase().includes('10.'))?.replace(/^doi:\s*/i, '');
    if (!title || !url) continue;
    const year = Number(date.slice(0, 4));
    records.push({
      title,
      url,
      ...(doi ? { doi } : {}),
      license: rights,
      journal: source,
      year: Number.isFinite(year) ? year : new Date().getUTCFullYear(),
      date,
      ...(set ? { set } : {}),
      ...(fullText ? { fullText } : {}),
    });
  }
  return records;
}

export function seedRagChunks(
  documents: Array<{
    id: string;
    excerpt: string;
    url: string;
    license: string;
    status: PoolStatus;
    scope: PoolScope;
    ownerId: string | null;
  }>,
): RagChunk[] {
  const chunks: RagChunk[] = [];
  for (const document of documents) {
    const parts = chunkText(document.excerpt);
    parts.forEach((icerik, chunk_id) => {
      chunks.push({
        schema_version: SIGI_SCHEMA_VERSION,
        document_id: document.id,
        chunk_id,
        kapsam: document.scope,
        kullanici_id: document.ownerId,
        dogrulama_durumu: document.status,
        brans: ['nursing'],
        kaynak_turu: 'bilgi_karti',
        kaynak_url: document.url,
        lisans_notu: document.license,
        icerik,
        dil: 'tr',
      });
    });
  }
  return chunks;
}
