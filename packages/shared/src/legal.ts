import { z } from 'zod';
import { schemaVersionSchema } from './schema-version.ts';

export const LEGAL_LAWYER_APPROVED = false;

export const legalDocumentIds = ['privacy', 'consent', 'terms'] as const;
export type LegalDocumentId = (typeof legalDocumentIds)[number];

export const legalTexts = {
  tr: {
    privacy:
      'Aydınlatma metni taslağı: MEDSIGHT hesap, bölüm ve eğitim kullanımı verilerini işler. Sağlık verisi ve not içeriği loglara yazılmaz. Özel mesajlar sunucuda AES-256-GCM ile şifreli saklanır; uçtan uca şifreleme yoktur. Bu metin hukukçu onayından geçmeden yayın metni sayılmaz.',
    consent:
      'Açık rıza taslağı: Eğitim amaçlı kullanım için gerekli olmayan işlemler ayrıca onay ister. Rıza geri alınabilir. Bu metin hukukçu onayından geçmeden yayın metni sayılmaz.',
    terms:
      'Kullanım koşulları taslağı: MEDSIGHT eğitim amaçlıdır; tanı veya tedavi koymaz. Hesap silme ve abonelik mağaza kurallarına bağlıdır. Bu metin hukukçu onayından geçmeden yayın metni sayılmaz.',
  },
  en: {
    privacy:
      'Draft privacy notice: MEDSIGHT processes account, department, and educational-use data. Health data and note content are not written to logs. Private messages are stored encrypted on the server with AES-256-GCM; there is no end-to-end encryption. This text is not a published notice until a lawyer approves it.',
    consent:
      'Draft explicit consent: actions that are not required for educational use need a separate approval. Consent can be withdrawn. This text is not a published notice until a lawyer approves it.',
    terms:
      'Draft terms of use: MEDSIGHT is for education; it does not diagnose or treat. Account deletion and subscriptions follow store rules. This text is not a published notice until a lawyer approves it.',
  },
} as const;

export function resolveLegalTexts(locale: string): {
  texts: (typeof legalTexts)['tr'] | (typeof legalTexts)['en'];
  usedOriginal: boolean;
  shownLocale: 'tr' | 'en';
} {
  if (locale === 'en' || locale.toLowerCase().startsWith('en-')) {
    return { texts: legalTexts.en, usedOriginal: false, shownLocale: 'en' };
  }
  if (locale === 'tr' || locale.toLowerCase().startsWith('tr-')) {
    return { texts: legalTexts.tr, usedOriginal: false, shownLocale: 'tr' };
  }
  return { texts: legalTexts.tr, usedOriginal: true, shownLocale: 'tr' };
}

export const legalConsentSchema = z.object({
  schema_version: schemaVersionSchema,
  privacyAccepted: z.literal(true),
  consentAccepted: z.literal(true),
  termsAccepted: z.literal(true),
});
export type LegalConsentInput = z.infer<typeof legalConsentSchema>;

export const legalStatusSchema = z.object({
  schema_version: schemaVersionSchema,
  lawyerApproved: z.boolean(),
  accepted: z.boolean(),
  documents: z.object({
    privacy: z.string().min(1),
    consent: z.string().min(1),
    terms: z.string().min(1),
  }),
});
export type LegalStatus = z.infer<typeof legalStatusSchema>;
