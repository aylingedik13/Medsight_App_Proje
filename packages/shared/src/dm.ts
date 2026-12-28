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

export const DM_ADULT_REQUIRED = 'Mesajlaşma yalnızca 18 yaşını onaylamış hesaplara açıktır.';
export const DM_BLOCKED = 'Mesaj şu anda gönderilemedi. Lütfen daha sonra tekrar deneyin.';
export const DM_REQUEST_PENDING = 'Mesaj isteği kabul edilmeden yeni mesaj gönderilemez.';
export const DM_MEDIA_DISABLED = 'Medya paylaşımı kapalıdır. Yalnızca metin gönderilebilir.';
export const DM_RATE_LIMIT = 'Çok sık mesaj gönderildi. Lütfen bekleyin.';
export const DM_REQUEST_LIMIT = 'Kısa sürede çok fazla mesaj isteği gönderildi.';
export const DM_NEW_ACCOUNT_LIMIT = 'Yeni hesaplar kısa sürede çok kişiye mesaj isteği atamaz.';
export const DM_SUSPICIOUS = 'Bu içerik incelemeye alındı.';
export const DM_LINK_WARNING = 'Dış bağlantı açılıyor';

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

export const dmUserActionSchema = z.object({
  schema_version: schemaVersionSchema,
  userId: idSchema,
});

export type DmAccess = z.infer<typeof dmAccessSchema>;
export type DmOpenInput = z.infer<typeof dmOpenSchema>;
export type DmSendInput = z.infer<typeof dmSendSchema>;
export type DmSettings = z.infer<typeof dmSettingsSchema>;
export type DmReportInput = z.infer<typeof dmReportSchema>;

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

export function defaultDmSettings(): Omit<DmSettings, 'schema_version'> {
  return {
    readReceipts: true,
    typingIndicator: true,
    notifications: true,
    hideNotificationContent: true,
  };
}
