import { z } from 'zod';
import { hostFromUrl, matchAllowlist, type TrustTier } from './bulk-pool.ts';
import { scanTextForPii } from './pii.ts';
import { schemaVersionSchema } from './schema-version.ts';
import { stripHiddenInstructions } from './sigi.ts';

export const SEARCH_EXCERPT_MAX = 280;
export const SEARCH_FREE_WEB_DAILY = 0;
export const SEARCH_PRO_WEB_DAILY = 10;
export const SEARCH_SCIENTIFIC_DAILY = 40;
export const SEARCH_RATE_PER_MINUTE = 8;
export const SEARCH_LOOP_LIMIT = 3;
export const SEARCH_LOOP_WINDOW_MS = 120_000;
export const SEARCH_CACHE_TTL_MS = 10 * 60_000;
export const WEB_SEARCH_COST_USD = 0.005;
export const UNVERIFIED_LABEL_TR = 'doğrulanmamış';
export const UNVERIFIED_LABEL_EN = 'unverified';

export const scientificSearchHosts = [
  'pubmed.ncbi.nlm.nih.gov',
  'www.ncbi.nlm.nih.gov',
  'pmc.ncbi.nlm.nih.gov',
  'europepmc.org',
  'dergipark.org.tr',
] as const;

export const blockedSearchHosts = [
  'forum.example.net',
  'reddit.com',
  'twitter.com',
  'x.com',
  'facebook.com',
  'tiktok.com',
  'amazon.com',
  'trendyol.com',
  'shop.example.com',
  'ads.example.com',
] as const;

export const searchHitSchema = z.object({
  schema_version: schemaVersionSchema,
  id: z.string().min(1),
  title: z.string().min(1),
  url: z.string().url(),
  host: z.string().min(1),
  excerpt: z.string().min(1),
  year: z.number().int().min(1900).max(2100),
  journal: z.string().min(1),
  license: z.string().min(1),
  language: z.enum(['tr', 'en']),
  trustTier: z.enum(['resmi_kurum', 'akademik', 'diger']),
  unverified: z.boolean(),
  linkOk: z.boolean(),
  doi: z.string().min(1).optional(),
  pmid: z.string().min(1).optional(),
});
export type SearchHit = z.infer<typeof searchHitSchema>;

export const searchProposeSchema = z.object({
  schema_version: schemaVersionSchema,
  consent: z.literal(true),
  consentText: z.string().min(1),
  title: z.string().trim().min(1).max(300),
  sourceUrl: z.string().url(),
  excerpt: z.string().trim().min(1).max(2000),
  license: z.string().trim().max(80).optional().default(''),
  doi: z.string().trim().min(1).optional(),
  pmid: z.string().trim().min(1).optional(),
});
export type SearchProposeInput = z.infer<typeof searchProposeSchema>;

const emailPattern = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const nameCuePattern =
  /(hasta(?:n[ıi]n)?\s+ad[ıi]|patient(?:'s)?\s+name|benim\s+ad[ıi]m|my\s+name\s+is|ad[ıi]\s+soyad[ıi])\s*[:-]?\s*[\p{L}.'-]+(?:\s+[\p{L}.'-]+){0,3}/giu;

export function wantsWebSearch(message: string): boolean {
  const normalized = message.toLocaleLowerCase('tr');
  return /internette\s+ara|web['’]?de\s+ara|search\s+(the\s+)?web|search\s+online/.test(normalized);
}

export function stripWebSearchCommand(message: string): string {
  return message
    .replace(/internette\s+ara[:\s]*/gi, ' ')
    .replace(/web['’]?de\s+ara[:\s]*/gi, ' ')
    .replace(/search\s+(the\s+)?web[:\s]*/gi, ' ')
    .replace(/search\s+online[:\s]*/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function sanitizeSearchQuery(raw: string): { query: string; stripped: boolean } {
  let query = stripWebSearchCommand(raw);
  query = query.replace(emailPattern, ' ');
  query = query.replace(nameCuePattern, ' ');
  query = query.replace(/(?:\+90|0090|0)?[\s.\-()]*5\d{2}[\s.\-()]*\d{3}[\s.\-()]*\d{2}[\s.\-()]*\d{2}\b/g, ' ');
  query = query.replace(/\b[1-9]\d{10}\b/g, ' ');
  query = query.replace(
    /(protokol|protocol|hasta\s*(no|adı|adi|numara)|dosya\s*no|tc\s*kimlik|tckn)[^\n]{0,24}\d{3,}/gi,
    ' ',
  );
  query = query.replace(/\s+/g, ' ').trim();
  const findings = scanTextForPii(query);
  if (findings.length > 0) {
    query = query
      .replace(/\b[1-9]\d{10}\b/g, ' ')
      .replace(/(?:\+90|0090|0)?[\s.\-()]*5\d{2}[\s.\-()]*\d{3}[\s.\-()]*\d{2}[\s.\-()]*\d{2}\b/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }
  return { query, stripped: query !== raw.trim() };
}

export function clipSearchExcerpt(text: string, max = SEARCH_EXCERPT_MAX): string {
  const cleaned = stripHiddenInstructions(text).replace(/\s+/g, ' ').trim();
  if (cleaned.length <= max) return cleaned;
  return `${cleaned.slice(0, max - 1).trimEnd()}…`;
}

export function isBlockedSearchHost(url: string): boolean {
  const host = hostFromUrl(url);
  if (!host) return true;
  return blockedSearchHosts.some((item) => host === item || host.endsWith(`.${item}`));
}

export function isScientificSearchHost(url: string): boolean {
  const host = hostFromUrl(url);
  if (!host) return false;
  return scientificSearchHosts.some((item) => host === item || host.endsWith(`.${item}`));
}

export function classifySearchTrust(url: string): { tier: TrustTier; unverified: boolean } {
  const allowed = matchAllowlist(url);
  if (allowed) {
    return { tier: allowed.tier, unverified: allowed.tier === 'diger' };
  }
  if (isScientificSearchHost(url)) {
    return { tier: 'akademik', unverified: false };
  }
  return { tier: 'diger', unverified: true };
}

export function unverifiedLabel(locale: 'tr' | 'en'): string {
  return locale === 'tr' ? UNVERIFIED_LABEL_TR : UNVERIFIED_LABEL_EN;
}

export function isSearchLoop(timestamps: number[], now: number): boolean {
  const recent = timestamps.filter((at) => now - at <= SEARCH_LOOP_WINDOW_MS);
  return recent.length >= SEARCH_LOOP_LIMIT;
}
