import { z } from 'zod';

export const SCHOLARSHIP_SCHEMA_VERSION = 1 as const;

export const SCHOLARSHIP_UNVERIFIED = 'Doğrulanmamış kurum yayınlanmaz.';
export const SCHOLARSHIP_UNLABELED_SPONSORED = 'Sponsorlu içerik etiketsiz yayınlanamaz.';
export const SCHOLARSHIP_OFFICIAL_HTTPS = 'Resmî bağlantı https olmalıdır.';

const httpsUrl = z
  .string()
  .url()
  .refine((value) => value.startsWith('https://'), SCHOLARSHIP_OFFICIAL_HTTPS);

export const scholarshipProviderSchema = z
  .object({
    schema_version: z.literal(SCHOLARSHIP_SCHEMA_VERSION),
    id: z.string().min(1),
    nameTr: z.string().min(1),
    nameEn: z.string().min(1),
    summaryTr: z.string().min(1),
    summaryEn: z.string().min(1),
    conditionsTr: z.string().min(1),
    conditionsEn: z.string().min(1),
    officialUrl: z.string().min(1),
    verified: z.boolean(),
    sponsored: z.boolean(),
    labeledSponsored: z.boolean(),
    sample: z.boolean(),
    lastVerifiedAt: z.string().min(1),
  })
  .strict();

export type ScholarshipProviderRecord = z.infer<typeof scholarshipProviderSchema>;

export const scholarshipListQuerySchema = z.object({
  schema_version: z.literal(SCHOLARSHIP_SCHEMA_VERSION).optional(),
  locale: z.string().optional(),
});

export type ScholarshipListQuery = z.infer<typeof scholarshipListQuerySchema>;

export type ScholarshipProviderView = {
  schema_version: typeof SCHOLARSHIP_SCHEMA_VERSION;
  id: string;
  name: string;
  summary: string;
  conditions: string;
  officialUrl: string;
  verified: true;
  sponsored: boolean;
  labeledSponsored: boolean;
  sample: boolean;
  lastVerifiedAt: string;
};

export const seedScholarshipProviders: ScholarshipProviderRecord[] = [
  {
    schema_version: SCHOLARSHIP_SCHEMA_VERSION,
    id: 'sample-provider-campus',
    nameTr: 'Örnek Kampüs Burs Masası',
    nameEn: 'Sample Campus Scholarship Desk',
    summaryTr: 'Bu kart örnek veridir. Gerçek bir kurumu temsil etmez.',
    summaryEn: 'This card is sample data. It does not represent a real institution.',
    conditionsTr: 'Başvuru koşulları kurumun örnek sayfasında yazar. Uygulama başvuru almaz.',
    conditionsEn: 'Application conditions are listed on the sample official page. The app does not take applications.',
    officialUrl: 'https://example.edu/sample/campus-scholarship',
    verified: true,
    sponsored: false,
    labeledSponsored: false,
    sample: true,
    lastVerifiedAt: '2026-12-20T09:00:00.000Z',
  },
  {
    schema_version: SCHOLARSHIP_SCHEMA_VERSION,
    id: 'sample-provider-clinic',
    nameTr: 'Örnek Klinik Eğitim Fonu',
    nameEn: 'Sample Clinic Education Fund',
    summaryTr: 'Örnek sponsorlu kurum kartı. Uygulama para toplamaz.',
    summaryEn: 'Sample sponsored institution card. The app does not collect money.',
    conditionsTr: 'Koşullar örnek metindir. Başvuru yalnızca örnek resmî bağlantıda yapılır.',
    conditionsEn: 'Conditions are sample text. Apply only through the sample official link.',
    officialUrl: 'https://example.edu/sample/clinic-fund',
    verified: true,
    sponsored: true,
    labeledSponsored: true,
    sample: true,
    lastVerifiedAt: '2026-12-18T09:00:00.000Z',
  },
  {
    schema_version: SCHOLARSHIP_SCHEMA_VERSION,
    id: 'sample-provider-unverified',
    nameTr: 'Örnek Doğrulanmamış Masa',
    nameEn: 'Sample Unverified Desk',
    summaryTr: 'Doğrulanmadığı için yayınlanmamalıdır.',
    summaryEn: 'Must not be published because it is unverified.',
    conditionsTr: 'Koşul yok.',
    conditionsEn: 'No conditions.',
    officialUrl: 'https://example.edu/sample/unverified',
    verified: false,
    sponsored: false,
    labeledSponsored: false,
    sample: true,
    lastVerifiedAt: '2026-12-01T09:00:00.000Z',
  },
  {
    schema_version: SCHOLARSHIP_SCHEMA_VERSION,
    id: 'sample-provider-unlabeled',
    nameTr: 'Örnek Etiketsiz Sponsor',
    nameEn: 'Sample Unlabeled Sponsor',
    summaryTr: 'Sponsor etiketi olmadığı için yayınlanmamalıdır.',
    summaryEn: 'Must not be published because the sponsor label is missing.',
    conditionsTr: 'Koşul yok.',
    conditionsEn: 'No conditions.',
    officialUrl: 'https://example.edu/sample/unlabeled',
    verified: true,
    sponsored: true,
    labeledSponsored: false,
    sample: true,
    lastVerifiedAt: '2026-12-01T09:00:00.000Z',
  },
  {
    schema_version: SCHOLARSHIP_SCHEMA_VERSION,
    id: 'sample-provider-http',
    nameTr: 'Örnek Güvensiz Bağlantı',
    nameEn: 'Sample Insecure Link',
    summaryTr: 'https olmadığı için yayınlanmamalıdır.',
    summaryEn: 'Must not be published because the link is not https.',
    conditionsTr: 'Koşul yok.',
    conditionsEn: 'No conditions.',
    officialUrl: 'http://example.edu/sample/insecure',
    verified: true,
    sponsored: false,
    labeledSponsored: false,
    sample: true,
    lastVerifiedAt: '2026-12-01T09:00:00.000Z',
  },
];

export function canPublishScholarshipProvider(
  item: unknown,
): { ok: true; value: ScholarshipProviderRecord } | { ok: false; reason: 'invalid' | 'unverified' | 'unlabeled_sponsored' | 'insecure_url' } {
  const parsed = scholarshipProviderSchema.safeParse(item);
  if (!parsed.success) return { ok: false, reason: 'invalid' };
  if (!parsed.data.verified) return { ok: false, reason: 'unverified' };
  if (!httpsUrl.safeParse(parsed.data.officialUrl).success) return { ok: false, reason: 'insecure_url' };
  if (parsed.data.sponsored && !parsed.data.labeledSponsored) return { ok: false, reason: 'unlabeled_sponsored' };
  return { ok: true, value: parsed.data };
}

export function publishScholarshipProviders(
  items: readonly unknown[] = seedScholarshipProviders,
): ScholarshipProviderRecord[] {
  const published: ScholarshipProviderRecord[] = [];
  for (const item of items) {
    const result = canPublishScholarshipProvider(item);
    if (result.ok) published.push(result.value);
  }
  return published;
}

export function viewScholarshipProvider(item: ScholarshipProviderRecord, locale: string): ScholarshipProviderView {
  const english = locale.toLowerCase().startsWith('en');
  return {
    schema_version: SCHOLARSHIP_SCHEMA_VERSION,
    id: item.id,
    name: english ? item.nameEn : item.nameTr,
    summary: english ? item.summaryEn : item.summaryTr,
    conditions: english ? item.conditionsEn : item.conditionsTr,
    officialUrl: item.officialUrl,
    verified: true,
    sponsored: item.sponsored,
    labeledSponsored: item.labeledSponsored,
    sample: item.sample,
    lastVerifiedAt: item.lastVerifiedAt,
  };
}
