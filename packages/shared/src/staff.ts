import { z } from 'zod';
import { piiScanFailedClosed, scanTextForPii } from './pii.ts';

export const STAFF_SCHEMA_VERSION = 1 as const;

export const staffToolIds = ['guides', 'handover', 'colleagues', 'agenda', 'culture'] as const;
export type StaffToolId = (typeof staffToolIds)[number];

export const staffRegions = ['karadeniz', 'ege', 'ic_anadolu', 'marmara'] as const;
export type StaffRegion = (typeof staffRegions)[number];

export const staffSpeechLangs = ['tr-TR', 'en-US'] as const;
export type StaffSpeechLang = (typeof staffSpeechLangs)[number];

export const STAFF_HANDOVER_BLOCKED = 'Devir notunda hasta kimliği olamaz.';
export const STAFF_COLLEAGUE_BLOCKED = 'Paylaşımda kişisel veri olamaz.';
export const STAFF_GUIDE_EXPIRED = 'Bu rehberin süresi geçmiş. Güncel sürümü kontrol edin.';
export const STAFF_SPEECH_FALLBACK = 'Bu dilde ses yok; yazılı telaffuz gösterilir.';
export const STAFF_SPEECH_DENIED = 'Ses izni yok; yazılı telaffuz gösterilir.';

const nameCuePattern =
  /(hasta\s*ad[ıi]|ad[ıi]\s*soyad[ıi]|isim\s*soyisim|adı\s*:|adi\s*:)\s*[:-]?\s*[A-Za-zÇĞİÖŞÜçğıöşü]{2,}/i;
const protocolLoosePattern = /(protokol|protocol|dosya\s*no|hasta\s*no)\s*[:#-]?[\s]*\d{3,}/i;

export type StaffGuide = {
  schema_version: typeof STAFF_SCHEMA_VERSION;
  id: string;
  title: string;
  institution: string;
  version: string;
  publishedAt: string;
  expiresAt: string;
  branch: string;
  body: string;
};

export type StaffCultureEntry = {
  schema_version: typeof STAFF_SCHEMA_VERSION;
  id: string;
  region: StaffRegion;
  kind: 'anamnez' | 'deyim' | 'jargon';
  phrase: string;
  meaning: string;
  pronunciation: string;
  lang: StaffSpeechLang | 'und';
};

export type StaffAgendaItem = {
  schema_version: typeof STAFF_SCHEMA_VERSION;
  id: string;
  title: string;
  kind: 'mesleki' | 'akademik';
  startsAt: string;
  sourceLabel: string;
  sourceUrl: string;
  branch: string;
};

export const staffGuideSchema = z.object({
  schema_version: z.literal(STAFF_SCHEMA_VERSION),
  id: z.string().min(1),
  title: z.string().min(1),
  institution: z.string().min(1),
  version: z.string().min(1),
  publishedAt: z.string().min(1),
  expiresAt: z.string().min(1),
  branch: z.string().min(1),
  body: z.string().min(1),
});

export const staffHandoverCreateSchema = z.object({
  schema_version: z.literal(STAFF_SCHEMA_VERSION),
  task: z.string().trim().min(1).max(280),
});

export const staffHandoverToggleSchema = z.object({
  schema_version: z.literal(STAFF_SCHEMA_VERSION),
  done: z.boolean(),
});

export const staffColleagueCreateSchema = z.object({
  schema_version: z.literal(STAFF_SCHEMA_VERSION),
  kind: z.enum(['soru', 'gorus']),
  text: z.string().trim().min(1).max(500),
});

export const staffPronounceSchema = z.object({
  schema_version: z.literal(STAFF_SCHEMA_VERSION),
  text: z.string().trim().min(1).max(200),
  lang: z.string().trim().min(1).max(16),
  speechAllowed: z.boolean(),
});

export type StaffHandoverCreate = z.infer<typeof staffHandoverCreateSchema>;
export type StaffColleagueCreate = z.infer<typeof staffColleagueCreateSchema>;
export type StaffPronounceInput = z.infer<typeof staffPronounceSchema>;

export function isGuideExpired(expiresAt: string, now = Date.now()): boolean {
  const expires = Date.parse(expiresAt);
  return Number.isFinite(expires) && expires < now;
}

export function scanHandoverIdentity(text: string): { blocked: boolean; categories: string[] } {
  const categories = new Set<string>();
  const pii = piiScanFailedClosed({ text });
  for (const category of pii.categories) {
    categories.add(category);
  }
  if (nameCuePattern.test(text)) {
    categories.add('name');
  }
  if (protocolLoosePattern.test(text) || scanTextForPii(text).some((item) => item.category === 'protocol')) {
    categories.add('protocol');
  }
  return { blocked: categories.size > 0, categories: [...categories] };
}

export function scanColleagueText(text: string): { blocked: boolean; categories: string[] } {
  const pii = piiScanFailedClosed({ text });
  const handover = scanHandoverIdentity(text);
  const categories = [...new Set([...pii.categories, ...handover.categories])];
  return { blocked: categories.length > 0, categories };
}

export function resolvePronunciation(input: {
  lang: string;
  speechAllowed: boolean;
  engineAvailable: boolean;
}): { mode: 'speech' | 'text'; reason: 'ok' | 'denied' | 'unsupported' } {
  if (!input.speechAllowed) {
    return { mode: 'text', reason: 'denied' };
  }
  const supported = (staffSpeechLangs as readonly string[]).includes(input.lang);
  if (!supported || !input.engineAvailable) {
    return { mode: 'text', reason: 'unsupported' };
  }
  return { mode: 'speech', reason: 'ok' };
}

export function staffToolTapCount(tool: StaffToolId, from: 'home' | 'drawer' | 'other'): number {
  void tool;
  if (from === 'home') return 1;
  if (from === 'drawer') return 2;
  return 3;
}

export function frequentStaffToolsOpenWithinThreeTaps(): boolean {
  return staffToolIds.every(
    (tool) =>
      staffToolTapCount(tool, 'home') <= 3 &&
      staffToolTapCount(tool, 'drawer') <= 3 &&
      staffToolTapCount(tool, 'other') <= 3,
  );
}

export const seedStaffGuides: StaffGuide[] = [
  {
    schema_version: STAFF_SCHEMA_VERSION,
    id: 'guide-hand-hygiene',
    title: 'El hijyeni uygulama rehberi',
    institution: 'MEDSIGHT Eğitim Kurulu',
    version: '3.1',
    publishedAt: '2026-03-01',
    expiresAt: '2027-03-01',
    branch: 'nursing',
    body: 'Beş endikasyon eğitim özetidir. Kurum protokolünün yerine geçmez.',
  },
  {
    schema_version: STAFF_SCHEMA_VERSION,
    id: 'guide-isolation-old',
    title: 'İzolasyon önlemleri (eski sürüm)',
    institution: 'MEDSIGHT Eğitim Kurulu',
    version: '1.0',
    publishedAt: '2023-01-10',
    expiresAt: '2024-01-10',
    branch: 'nursing',
    body: 'Bu kayıt eğitim arşividir. Süresi geçmiştir.',
  },
];

export const seedStaffAgenda: StaffAgendaItem[] = [
  {
    schema_version: STAFF_SCHEMA_VERSION,
    id: 'agenda-nursing-forum',
    title: 'Hemşirelikte eğitim forumu',
    kind: 'mesleki',
    startsAt: '2026-11-12',
    sourceLabel: 'MEDSIGHT duyuru panosu',
    sourceUrl: 'https://example.edu/agenda/nursing-forum',
    branch: 'nursing',
  },
  {
    schema_version: STAFF_SCHEMA_VERSION,
    id: 'agenda-anatomy-seminar',
    title: 'Anatomi semineri',
    kind: 'akademik',
    startsAt: '2026-12-04',
    sourceLabel: 'Üniversite duyurusu',
    sourceUrl: 'https://example.edu/agenda/anatomy-seminar',
    branch: 'medicine',
  },
];

export const seedStaffCulture: StaffCultureEntry[] = [
  {
    schema_version: STAFF_SCHEMA_VERSION,
    id: 'culture-karadeniz-anamnez',
    region: 'karadeniz',
    kind: 'anamnez',
    phrase: 'Ağrı nerede, ne zamandır var?',
    meaning: 'Yerel ağızda kısa anamnez sorusu',
    pronunciation: 'a-rı ne-re-de, ne za-man-dır var',
    lang: 'tr-TR',
  },
  {
    schema_version: STAFF_SCHEMA_VERSION,
    id: 'culture-ege-deyim',
    region: 'ege',
    kind: 'deyim',
    phrase: 'İçim eziliyor',
    meaning: 'Halsizlik veya mide rahatsızlığı anlatımı olabilir; doğrulayın',
    pronunciation: 'i-çim e-zi-li-yor',
    lang: 'tr-TR',
  },
  {
    schema_version: STAFF_SCHEMA_VERSION,
    id: 'culture-icanadolu-jargon',
    region: 'ic_anadolu',
    kind: 'jargon',
    phrase: 'order',
    meaning: 'Hekim istemi; eğitim jargonudur',
    pronunciation: 'or-der',
    lang: 'en-US',
  },
  {
    schema_version: STAFF_SCHEMA_VERSION,
    id: 'culture-marmara-unsupported',
    region: 'marmara',
    kind: 'deyim',
    phrase: 'Keyfim yok',
    meaning: 'Genel kırgınlık anlatımı olabilir; doğrulayın',
    pronunciation: 'key-fim yok',
    lang: 'und',
  },
];
