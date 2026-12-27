import { z } from 'zod';

export const OPPORTUNITY_SCAN_SCHEMA_VERSION = 1 as const;
export const OPPORTUNITY_SCAN_DEFAULT_PER_DAY = 2;
export const OPPORTUNITY_SCAN_QUERY_USD = 0.001;
export const OPPORTUNITY_SCAN_DAILY_CAP_USD = 0.5;
export const OPPORTUNITY_SCAN_MONTHLY_CAP_USD = 5;

export const opportunityScanKinds = [
  'burs',
  'staj',
  'konferans',
  'hackathon',
  'hibe',
  'degisim',
  'kurs',
  'girisim',
  'bulusma',
] as const;
export const opportunityScanChannels = ['news', 'opportunity'] as const;
export const opportunityScanStatuses = [
  'candidate',
  'verified_pending',
  'needs_review',
  'blocked',
  'approved',
  'rejected',
] as const;
export const opportunityScanStopReasons = [
  'frequency',
  'daily_cap',
  'monthly_cap',
  'global_cap',
  'provider_error',
] as const;
export const opportunityFeeStatuses = ['free', 'paid', 'unknown'] as const;
export const opportunityScanFrequencies = [1, 2, 24] as const;

export type OpportunityScanKind = (typeof opportunityScanKinds)[number];
export type OpportunityScanChannel = (typeof opportunityScanChannels)[number];
export type OpportunityScanStatus = (typeof opportunityScanStatuses)[number];
export type OpportunityScanStopReason = (typeof opportunityScanStopReasons)[number];
export type OpportunityFeeStatus = (typeof opportunityFeeStatuses)[number];
export type OpportunityScanFrequency = (typeof opportunityScanFrequencies)[number];

const httpsUrl = z
  .string()
  .url()
  .refine((value) => value.startsWith('https://'), 'Kaynak bağlantısı https olmalıdır');

export const opportunitySearchHitSchema = z.object({
  schema_version: z.literal(OPPORTUNITY_SCAN_SCHEMA_VERSION),
  providerId: z.string().min(1),
  title: z.string().min(1),
  summary: z.string().min(1),
  sourceName: z.string().min(1),
  sourceUrl: httpsUrl,
  officialUrl: httpsUrl.optional(),
  country: z.string().min(1),
  online: z.boolean(),
  feeStatus: z.enum(opportunityFeeStatuses),
  deadlineAt: z.string().nullable(),
  publishedAt: z.string().min(1),
  branch: z.string().min(1),
  department: z.string().min(1),
  lang: z.enum(['tr', 'en']),
  kindHint: z.enum(opportunityScanKinds).optional(),
  sponsored: z.boolean(),
  labeledSponsored: z.boolean(),
  fullText: z.string().optional(),
});

export type OpportunitySearchHit = z.infer<typeof opportunitySearchHitSchema>;

export const opportunityScanCandidateSchema = z.object({
  schema_version: z.literal(OPPORTUNITY_SCAN_SCHEMA_VERSION),
  id: z.string().min(1),
  fingerprint: z.string().min(1),
  channel: z.enum(opportunityScanChannels),
  kind: z.enum(opportunityScanKinds).nullable(),
  title: z.string().min(1),
  summary: z.string().min(1),
  sourceName: z.string().min(1),
  sourceUrl: httpsUrl,
  officialUrl: httpsUrl,
  sourceUrls: z.array(httpsUrl).min(1),
  country: z.string().min(1),
  online: z.boolean(),
  feeStatus: z.enum(opportunityFeeStatuses),
  deadlineAt: z.string().nullable(),
  publishedAt: z.string().min(1),
  branch: z.string().min(1),
  department: z.string().min(1),
  lang: z.enum(['tr', 'en']),
  sponsored: z.boolean(),
  labeledSponsored: z.boolean(),
  contentHash: z.string().min(1),
  status: z.enum(opportunityScanStatuses),
  reasons: z.array(z.string()),
  expired: z.boolean(),
});

export type OpportunityScanCandidate = z.infer<typeof opportunityScanCandidateSchema>;

export const opportunityScanPublishedSchema = opportunityScanCandidateSchema.extend({
  status: z.literal('approved'),
});

export type OpportunityScanPublished = z.infer<typeof opportunityScanPublishedSchema>;

export const opportunityScanSettingsSchema = z.object({
  schema_version: z.literal(OPPORTUNITY_SCAN_SCHEMA_VERSION),
  scansPerDay: z.union([z.literal(1), z.literal(2), z.literal(24)]),
  dailyCapUsd: z.number().positive(),
  monthlyCapUsd: z.number().positive(),
});

export type OpportunityScanSettings = z.infer<typeof opportunityScanSettingsSchema>;

export const opportunityScanReviewSchema = z.object({
  schema_version: z.literal(OPPORTUNITY_SCAN_SCHEMA_VERSION),
  decision: z.enum(['approve', 'reject']),
});

export type OpportunityScanReview = z.infer<typeof opportunityScanReviewSchema>;

export const opportunityScanListQuerySchema = z.object({
  schema_version: z.literal(OPPORTUNITY_SCAN_SCHEMA_VERSION).optional(),
  cursor: z.string().optional(),
});

const officialHostSuffixes = ['.gov.tr', '.edu.tr', '.gov', '.edu', '.ac.uk'] as const;
const officialHosts = [
  'who.int',
  'tubitak.gov.tr',
  'yok.gov.tr',
  'ua.gov.tr',
  'saglik.gov.tr',
  'nih.gov',
  'europa.eu',
] as const;
const knownOrganizers = ['tubitak', 'yok', 'who', 'unicef', 'abb', 'istanbul teknik', 'hacettepe'] as const;

export function classifyNewsOrOpportunity(input: {
  title: string;
  summary: string;
  deadlineAt: string | null;
}): OpportunityScanChannel {
  if (input.deadlineAt) return 'opportunity';
  const text = `${input.title} ${input.summary}`.toLocaleLowerCase('tr');
  const markers = ['başvuru', 'basvuru', 'kayıt', 'kayit', 'son tarih', 'deadline', 'apply', 'application', 'register'];
  return markers.some((marker) => text.includes(marker)) ? 'opportunity' : 'news';
}

export function inferOpportunityKind(input: {
  title: string;
  summary: string;
  kindHint?: OpportunityScanKind;
}): OpportunityScanKind {
  if (input.kindHint) return input.kindHint;
  const text = `${input.title} ${input.summary}`.toLocaleLowerCase('tr');
  if (text.includes('hackathon') || text.includes('yarışma') || text.includes('yarisma')) return 'hackathon';
  if (text.includes('hibe') || text.includes('grant')) return 'hibe';
  if (text.includes('değişim') || text.includes('degisim') || text.includes('erasmus') || text.includes('gönüllü')) {
    return 'degisim';
  }
  if (text.includes('kurs') || text.includes('eğitim program') || text.includes('course')) return 'kurs';
  if (text.includes('girişim') || text.includes('startup')) return 'girisim';
  if (text.includes('buluşma') || text.includes('summit')) return 'bulusma';
  if (text.includes('staj') || text.includes('intern')) return 'staj';
  if (text.includes('konferans') || text.includes('kongre') || text.includes('conference')) return 'konferans';
  return 'burs';
}

export function hostFromHttpsUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') return null;
    return parsed.hostname.toLocaleLowerCase('en');
  } catch {
    return null;
  }
}

export function isOfficialOpportunityHost(url: string): boolean {
  const host = hostFromHttpsUrl(url);
  if (!host) return false;
  if (officialHosts.some((item) => host === item || host.endsWith(`.${item}`))) return true;
  return officialHostSuffixes.some((suffix) => host.endsWith(suffix));
}

export function opportunityContentHash(
  hit: Pick<OpportunitySearchHit, 'title' | 'summary' | 'deadlineAt' | 'feeStatus'>,
): string {
  return [hit.title.trim(), hit.summary.trim(), hit.deadlineAt ?? '', hit.feeStatus].join('|').toLocaleLowerCase('en');
}

export function opportunityFingerprint(hit: Pick<OpportunitySearchHit, 'title' | 'deadlineAt' | 'branch'>): string {
  const title = hit.title.trim().toLocaleLowerCase('tr').replace(/\s+/g, ' ');
  return `${title}|${hit.deadlineAt ?? 'none'}|${hit.branch.trim().toLocaleLowerCase('en')}`;
}

export function asksForPayment(hit: Pick<OpportunitySearchHit, 'title' | 'summary' | 'feeStatus'>): boolean {
  if (hit.feeStatus === 'paid') return true;
  const text = `${hit.title} ${hit.summary}`.toLocaleLowerCase('tr');
  return ['ücret yatır', 'ucret yatir', 'ödeme yap', 'odeme yap', 'pay now', 'wire transfer', 'iban'].some((marker) =>
    text.includes(marker),
  );
}

export function predatorySignals(hit: Pick<OpportunitySearchHit, 'title' | 'summary' | 'sourceName' | 'sourceUrl' | 'officialUrl'>): string[] {
  const text = `${hit.title} ${hit.summary} ${hit.sourceName}`.toLocaleLowerCase('tr');
  const reasons: string[] = [];
  const official = isOfficialOpportunityHost(hit.officialUrl ?? hit.sourceUrl);
  const known = knownOrganizers.some((name) => text.includes(name) || hit.sourceName.toLocaleLowerCase('tr').includes(name));
  if (!official && !known) reasons.push('Duzenleyen taninmis veya resmi kurum degil');
  if (['yayın ücreti', 'yayin ucreti', 'publication fee', 'hemen kabul', 'acil kayıt', 'guaranteed acceptance'].some((marker) => text.includes(marker))) {
    reasons.push('Yayin ucreti veya acele baskisi var');
  }
  if (['predatory', 'sahte kongre', 'sahte dergi'].some((marker) => text.includes(marker))) {
    reasons.push('Supheli kongre veya dergi isareti');
  }
  return reasons;
}

export function verifyOpportunityHit(hit: OpportunitySearchHit, nowMs: number): {
  channel: OpportunityScanChannel;
  kind: OpportunityScanKind | null;
  status: Exclude<OpportunityScanStatus, 'approved' | 'rejected' | 'candidate'>;
  reasons: string[];
  expired: boolean;
} {
  const channel = classifyNewsOrOpportunity(hit);
  const kind =
    channel === 'opportunity'
      ? inferOpportunityKind({
          title: hit.title,
          summary: hit.summary,
          ...(hit.kindHint ? { kindHint: hit.kindHint } : {}),
        })
      : null;
  const reasons: string[] = [];
  const officialUrl = hit.officialUrl ?? hit.sourceUrl;
  if (!hit.sourceUrl.startsWith('https://') || !officialUrl.startsWith('https://')) {
    reasons.push('Kaynak baglantisi https degil');
  }
  if (channel === 'opportunity' && !hit.deadlineAt) {
    reasons.push('Basvuru veya son tarih yok');
  }
  if (asksForPayment(hit)) reasons.push('Para isteniyor');
  const predatory = channel === 'opportunity' ? predatorySignals({ ...hit, officialUrl }) : [];
  reasons.push(...predatory);
  if (!isOfficialOpportunityHost(officialUrl)) reasons.push('Resmi alan adi dogrulanamadi');
  if (hit.sponsored && !hit.labeledSponsored) reasons.push('Sponsorlu icerik etiketsiz');

  const expired = Boolean(hit.deadlineAt && Date.parse(hit.deadlineAt) < nowMs);
  if (expired) reasons.push('Suresi gecmis');

  let status: 'verified_pending' | 'needs_review' | 'blocked' = 'verified_pending';
  if (asksForPayment(hit) || predatory.length > 0 || (hit.sponsored && !hit.labeledSponsored)) {
    status = 'blocked';
  } else if (reasons.length > 0) {
    status = 'needs_review';
  }
  return { channel, kind, status, reasons, expired };
}

export function clipOpportunitySummary(text: string, max = 240): string {
  const trimmed = text.replace(/\s+/g, ' ').trim();
  if (trimmed.length <= max) return trimmed;
  return `${trimmed.slice(0, max - 1).trim()}…`;
}

export function mergeOpportunityHits(hits: OpportunitySearchHit[], nowMs: number): OpportunityScanCandidate[] {
  const groups = new Map<string, OpportunitySearchHit[]>();
  for (const hit of hits) {
    const parsed = opportunitySearchHitSchema.safeParse(hit);
    if (!parsed.success) continue;
    const key = opportunityFingerprint(parsed.data);
    const current = groups.get(key) ?? [];
    current.push(parsed.data);
    groups.set(key, current);
  }

  const merged: OpportunityScanCandidate[] = [];
  for (const group of groups.values()) {
    const primary = group[0];
    if (!primary) continue;
    const verified = verifyOpportunityHit(primary, nowMs);
    const sourceUrls = [...new Set(group.map((item) => item.sourceUrl))];
    merged.push({
      schema_version: OPPORTUNITY_SCAN_SCHEMA_VERSION,
      id: `scan-${opportunityFingerprint(primary).replace(/[^a-z0-9]+/gi, '-').slice(0, 48)}`,
      fingerprint: opportunityFingerprint(primary),
      channel: verified.channel,
      kind: verified.kind,
      title: primary.title,
      summary: clipOpportunitySummary(primary.summary),
      sourceName: primary.sourceName,
      sourceUrl: primary.sourceUrl,
      officialUrl: primary.officialUrl ?? primary.sourceUrl,
      sourceUrls,
      country: primary.online ? 'online' : primary.country,
      online: primary.online,
      feeStatus: primary.feeStatus,
      deadlineAt: primary.deadlineAt,
      publishedAt: primary.publishedAt,
      branch: primary.branch,
      department: primary.department,
      lang: primary.lang,
      sponsored: primary.sponsored,
      labeledSponsored: primary.labeledSponsored,
      contentHash: opportunityContentHash(primary),
      status: verified.status,
      reasons: verified.reasons,
      expired: verified.expired,
    });
  }
  return merged;
}

export function buildOpportunityScanQueries(input: { branch: string; department: string }): string[] {
  const categoriesTr = [
    'burs',
    'staj',
    'konferans',
    'hackathon',
    'hibe',
    'değişim gönüllülük',
    'kurs eğitim',
    'sağlık teknolojisi girişim',
    'yapay zeka sağlık',
  ];
  const categoriesEn = [
    'scholarship',
    'internship',
    'conference',
    'hackathon',
    'research grant',
    'exchange volunteering',
    'course training',
    'health tech program',
    'AI health meeting',
  ];
  const newsTr = [`${input.branch} sağlık haberleri`, `${input.department} tıp gündemi`];
  const newsEn = [`${input.branch} health news`, `${input.department} medical news`];
  return [
    ...categoriesTr.map((item) => `${input.branch} ${input.department} ${item}`),
    ...categoriesEn.map((item) => `${input.branch} ${input.department} ${item}`),
    ...newsTr,
    ...newsEn,
  ];
}

export function scanIntervalMs(scansPerDay: OpportunityScanFrequency): number {
  return Math.floor(86_400_000 / scansPerDay);
}

export function shouldRunOpportunityScan(input: {
  nowMs: number;
  lastScanAt: number | null;
  scansPerDay: OpportunityScanFrequency;
}): boolean {
  if (input.lastScanAt === null) return true;
  return input.nowMs - input.lastScanAt >= scanIntervalMs(input.scansPerDay);
}

export function canPublishOpportunityCandidate(item: OpportunityScanCandidate): boolean {
  return item.status === 'approved' && item.officialUrl.startsWith('https://') && !(item.sponsored && !item.labeledSponsored);
}

export function userVisibleScanItems(items: OpportunityScanCandidate[]): OpportunityScanPublished[] {
  return items.filter(canPublishOpportunityCandidate).map((item) => ({ ...item, status: 'approved' as const }));
}
