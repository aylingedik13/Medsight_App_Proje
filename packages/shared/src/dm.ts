import { z } from 'zod';
import { scanModeration } from './moderation.ts';
import { scanTextForPii } from './pii.ts';
import { schemaVersionSchema } from './schema-version.ts';

export const DM_SCHEMA_VERSION = 1;
export const DM_TEXT_MAX = 2_000;
export const DM_PAGE_SIZE = 20;
export const DM_MESSAGE_RATE_LIMIT = 20;
export const DM_MESSAGE_RATE_WINDOW_MS = 60_000;
export const DM_REQUEST_RATE_LIMIT = 8;
export const DM_REQUEST_RATE_WINDOW_MS = 60 * 60 * 1000;
export const DM_NEW_ACCOUNT_MS = 7 * 24 * 60 * 60 * 1000;
export const DM_NEW_ACCOUNT_REQUEST_LIMIT = 3;
export const DM_NEW_ACCOUNT_REQUEST_WINDOW_MS = 24 * 60 * 60 * 1000;
export const DM_TYPING_TTL_MS = 4_000;
export const DM_POLL_MS = 2_500;
export const DM_RETENTION_MS = 730 * 24 * 60 * 60 * 1000;
export const DM_MEDIA_MAX_BYTES = 8 * 1024 * 1024;
export const DM_MEDIA_DAILY_LIMIT = 20;
export const dmMediaMimes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'] as const;
export type DmMediaMime = (typeof dmMediaMimes)[number];
export const dmCardKinds = ['opportunity', 'source', 'note', 'article', 'case', 'model3d'] as const;
export type DmCardKind = (typeof dmCardKinds)[number];

export const DM_ADULT_REQUIRED = 'Mesajlaşma yalnızca 18 yaşını onaylamış hesaplara açıktır.';
export const DM_BLOCKED = 'Mesaj şu anda gönderilemedi. Lütfen daha sonra tekrar deneyin.';
export const DM_REQUEST_PENDING = 'Mesaj isteği kabul edilmeden yeni mesaj gönderilemez.';
export const DM_MEDIA_DISABLED = 'Medya paylaşımı kapalıdır. Yalnızca metin gönderilebilir.';
export const DM_RATE_LIMIT = 'Çok sık mesaj gönderildi. Lütfen bekleyin.';
export const DM_REQUEST_LIMIT = 'Kısa sürede çok fazla mesaj isteği gönderildi.';
export const DM_NEW_ACCOUNT_LIMIT = 'Yeni hesaplar kısa sürede çok kişiye mesaj isteği atamaz.';
export const DM_SUSPICIOUS = 'Bu içerik incelemeye alındı.';
export const DM_LINK_WARNING = 'Dış bağlantı açılıyor';
export const DM_MEDIA_TYPE = 'Yalnızca JPEG, PNG, WebP veya PDF gönderilebilir.';
export const DM_MEDIA_SIZE = 'Dosya en fazla 8 MB olabilir.';
export const DM_MEDIA_DAILY = 'Günlük medya gönderme sınırına ulaşıldı.';
export const DM_MEDIA_REQUEST = 'Medya yalnızca karşılıklı onaylanmış sohbette gönderilebilir.';
export const DM_MEDIA_SCAN = 'Medya güvenlik taramasından geçemedi.';
export const DM_CARD_LICENSE = 'Kaynak kartında lisans ve bağlantı zorunludur.';
export const DM_SAVE_WARNING = 'Hasta kimliği içeren görselleri cihazına kaydetme.';

export const dmReportReasons = ['harassment', 'fraud', 'inappropriate_media', 'personal_info', 'other'] as const;
export type DmReportReason = (typeof dmReportReasons)[number];

export const dmThreadStatuses = ['request', 'open'] as const;
export type DmThreadStatus = (typeof dmThreadStatuses)[number];

const idSchema = z.string().min(1).max(80);
const usernameSchema = z.string().trim().min(3).max(32);

export const dmAccessSchema = z.object({
  schema_version: schemaVersionSchema,
  allowed: z.boolean(),
  adultConfirmed: z.boolean(),
  mediaEnabled: z.boolean(),
});

export const dmOpenSchema = z.object({
  schema_version: schemaVersionSchema,
  username: usernameSchema,
  text: z.string().trim().min(1).max(DM_TEXT_MAX),
});

export const dmSendSchema = z.object({
  schema_version: schemaVersionSchema,
  text: z.string().trim().min(1).max(DM_TEXT_MAX),
  replyToId: idSchema.optional(),
});

export const dmSettingsSchema = z.object({
  schema_version: schemaVersionSchema,
  readReceipts: z.boolean(),
  typingIndicator: z.boolean(),
  notifications: z.boolean(),
  hideNotificationContent: z.boolean(),
});

export const dmReportSchema = z.object({
  schema_version: schemaVersionSchema,
  threadId: idSchema,
  messageId: idSchema.optional(),
  reason: z.enum(dmReportReasons),
});

export const dmMediaUploadSchema = z.object({
  schema_version: schemaVersionSchema,
  threadId: idSchema,
  filename: z.string().trim().min(1).max(180),
  mime: z.enum(dmMediaMimes),
  contentBase64: z.string().min(8).max(12_000_000),
});

export const dmCardSchema = z.object({
  kind: z.enum(dmCardKinds),
  title: z.string().trim().min(1).max(160),
  subtitle: z.string().trim().max(160).optional(),
  href: z.string().trim().max(500).optional(),
  license: z.string().trim().max(40).optional(),
  sourceUrl: z.string().trim().max(500).optional(),
});

export const dmSendCardSchema = z.object({
  schema_version: schemaVersionSchema,
  card: dmCardSchema,
  replyToId: idSchema.optional(),
});

export const dmAdminRestrictSchema = z.object({
  schema_version: schemaVersionSchema,
  userId: idSchema,
});

export const dmUserActionSchema = z.object({
  schema_version: schemaVersionSchema,
  userId: idSchema,
});

export type DmAccess = z.infer<typeof dmAccessSchema>;
export type DmOpenInput = z.infer<typeof dmOpenSchema>;
export type DmSendInput = z.infer<typeof dmSendSchema>;
export type DmSettings = z.infer<typeof dmSettingsSchema>;
export type DmReportInput = z.infer<typeof dmReportSchema>;
export type DmMediaUploadInput = z.infer<typeof dmMediaUploadSchema>;
export type DmCard = z.infer<typeof dmCardSchema>;
export type DmSendCardInput = z.infer<typeof dmSendCardSchema>;

const cardPattern = /\b(?:\d[ -]*?){13,19}\b/;
const ibanPattern = /\bTR\d{2}[\s]?(?:\d{4}[\s]?){5}\d{2}\b/i;
const linkPattern = /https?:\/\/[^\s]+/i;

export function dmContainsLink(text: string): boolean {
  return linkPattern.test(text);
}

export function scanDmText(text: string): {
  blocked: boolean;
  suspicious: boolean;
  reasons: string[];
} {
  const reasons: string[] = [];
  const pii = scanTextForPii(text);
  if (pii.length > 0) {
    reasons.push('pii');
  }
  if (cardPattern.test(text) || ibanPattern.test(text) || /\b(iban|kart numarasi|kart numarası|cvv)\b/i.test(text)) {
    reasons.push('personal_info');
  }
  const moderation = scanModeration(text);
  if (moderation.blocked) {
    reasons.push(...moderation.categories);
  }
  if (/\b(tehdit|öldürürüm|oldururum|hesabini kapat)\b/i.test(text)) {
    reasons.push('threat');
  }
  const suspicious = reasons.length > 0;
  return {
    blocked: pii.length > 0,
    suspicious,
    reasons,
  };
}

const malwareNeedles = ['eicar', 'x5o!p%@ap[4\\pzx54(p^)7cc)7}$eicar'];
const inappropriateNeedles = ['nude', 'ciplak', 'çıplak', 'nsfw', 'siddet', 'şiddet', 'gore'];

export function scanDmMalware(input: { filename: string; mime: string; bytes: Uint8Array }): {
  blocked: boolean;
  uncertain: boolean;
  reasons: string[];
} {
  const reasons: string[] = [];
  const name = input.filename.toLocaleLowerCase('tr');
  if (/\.(exe|dll|bat|cmd|msi|zip|rar|7z|js|apk)$/i.test(name)) {
    reasons.push('executable_or_archive');
  }
  if (input.bytes.length >= 2 && input.bytes[0] === 0x4d && input.bytes[1] === 0x5a) {
    reasons.push('pe_header');
  }
  if (input.bytes.length >= 2 && input.bytes[0] === 0x50 && input.bytes[1] === 0x4b) {
    reasons.push('archive_header');
  }
  const sample = new TextDecoder('utf-8', { fatal: false }).decode(input.bytes.slice(0, 2048)).toLocaleLowerCase('en');
  if (malwareNeedles.some((needle) => sample.includes(needle))) {
    reasons.push('malware_signature');
  }
  if (!dmMediaMimes.includes(input.mime as DmMediaMime)) {
    reasons.push('mime');
  }
  return { blocked: reasons.length > 0, uncertain: false, reasons };
}

export function scanDmInappropriate(input: {
  filename: string;
  ocrText?: string;
  ocrFailed?: boolean;
  faces?: number | 'failed' | 'uncertain';
}): { blocked: boolean; review: boolean; reasons: string[] } {
  const reasons: string[] = [];
  if (input.ocrFailed || input.faces === 'failed' || input.faces === 'uncertain') {
    return { blocked: true, review: true, reasons: ['scan_uncertain'] };
  }
  const haystack = `${input.filename} ${input.ocrText ?? ''}`.toLocaleLowerCase('tr');
  if (inappropriateNeedles.some((needle) => haystack.includes(needle))) {
    reasons.push('inappropriate');
  }
  if (typeof input.faces === 'number' && input.faces > 0) {
    reasons.push('face');
  }
  return { blocked: reasons.length > 0, review: reasons.length > 0, reasons };
}

export function cardLicenseOk(card: DmCard): boolean {
  if (card.kind !== 'source' && card.kind !== 'article') {
    return true;
  }
  const license = card.license?.trim() ?? '';
  const source = (card.sourceUrl ?? card.href ?? '').trim();
  if (!license || !source) return false;
  if (/nc/i.test(license) && !/cc0|cc-by(?!-nc)/i.test(license)) return false;
  return /^https:\/\//i.test(source);
}

export function defaultDmSettings(): Omit<DmSettings, 'schema_version'> {
  return {
    readReceipts: true,
    typingIndicator: true,
    notifications: true,
    hideNotificationContent: true,
  };
}
