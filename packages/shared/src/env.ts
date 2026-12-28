import { z } from 'zod';

const booleanFromEnv = z
  .enum(['true', 'false'])
  .transform((value) => value === 'true');

const positiveNumberFromEnv = z
  .string()
  .min(1)
  .transform((value) => Number(value))
  .refine((value) => Number.isFinite(value) && value > 0, {
    message: 'Pozitif sayı olmalıdır',
  });

const optionalPositiveNumberFromEnv = z
  .string()
  .optional()
  .transform((value) => (value === undefined || value === '' ? undefined : Number(value)))
  .refine((value) => value === undefined || (Number.isFinite(value) && value > 0), {
    message: 'Pozitif sayı olmalıdır',
  });

const optionalRateFromEnv = z
  .string()
  .optional()
  .transform((value) => (value === undefined || value === '' ? undefined : Number(value)))
  .refine((value) => value === undefined || (Number.isFinite(value) && value >= 0 && value <= 1), {
    message: 'Oran 0 ile 1 arasında olmalıdır',
  });

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']),
    APP_ENV: z.enum(['development', 'production']),
    DATABASE_URL: z.string().min(1, 'DATABASE_URL zorunludur'),
    REDIS_URL: z.string().min(1, 'REDIS_URL zorunludur'),
    API_HOST: z.string().min(1),
    API_PORT: z
      .string()
      .min(1)
      .transform((value) => Number(value))
      .refine((value) => Number.isInteger(value) && value > 0 && value < 65536, {
        message: 'API_PORT geçersiz',
      }),
    LLM_API_KEY_DEV: z.string().min(1, 'LLM_API_KEY_DEV zorunludur'),
    LLM_API_KEY_PROD: z.string().min(1, 'LLM_API_KEY_PROD zorunludur'),
    DEV_MONTHLY_SPEND_CAP_USD: positiveNumberFromEnv,
    PROD_MONTHLY_SPEND_CAP_USD: positiveNumberFromEnv,
    PAID_FEATURES_ENABLED: booleanFromEnv,
    AUTH_SECRET: z.string().min(16, 'AUTH_SECRET en az 16 karakter olmalıdır'),
    IDENTITY_STORE: z.enum(['memory', 'postgres']).optional().default('postgres'),
    ADMIN_EMAIL: z
      .string()
      .optional()
      .transform((value) => {
        const trimmed = value?.trim().toLowerCase() ?? '';
        return trimmed.length > 0 ? trimmed : undefined;
      })
      .refine((value) => value === undefined || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), {
        message: 'ADMIN_EMAIL geçersiz',
      }),
    SMS_PROVIDER: z.enum(['mock']).optional().default('mock'),
    OCR_PROVIDER: z.enum(['mock']).optional().default('mock'),
    FACE_PROVIDER: z.enum(['mock']).optional().default('mock'),
    USER_DAILY_PAID_QUOTA: positiveNumberFromEnv.optional(),
    USER_MONTHLY_PAID_QUOTA: positiveNumberFromEnv.optional(),
    LLM_PROVIDER: z.enum(['mock']).optional().default('mock'),
    DOI_PROVIDER: z.enum(['mock']).optional().default('mock'),
    OAI_PROVIDER: z.enum(['mock']).optional().default('mock'),
    SIGI_DAILY_LIMIT: positiveNumberFromEnv.optional(),
    SIGI_ADMIN_POOL_UPLOAD: booleanFromEnv.optional().default(true),
    SEARCH_PROVIDER: z.enum(['mock']).optional().default('mock'),
    WEB_SEARCH_ENABLED: booleanFromEnv.optional().default(false),
    SEARCH_FREE_WEB_DAILY: z
      .string()
      .optional()
      .transform((value) => (value === undefined || value === '' ? 0 : Number(value)))
      .refine((value) => Number.isInteger(value) && value >= 0, { message: 'SEARCH_FREE_WEB_DAILY geçersiz' }),
    SEARCH_PRO_WEB_DAILY: positiveNumberFromEnv.optional(),
    MARKETPLACE_PHOTOS_ENABLED: booleanFromEnv.optional().default(false),
    MESSAGES_MEDIA_ENABLED: booleanFromEnv.optional().default(false),
    IAP_PROVIDER: z.enum(['mock']).optional().default('mock'),
    PRO_MONTHLY_PRICE_USD: optionalPositiveNumberFromEnv,
    STORE_COMMISSION_RATE: optionalRateFromEnv,
    PRICE_MARGIN_RATE: optionalRateFromEnv,
    FREE_DAILY_QUOTA: optionalPositiveNumberFromEnv,
    FREE_MONTHLY_QUOTA: optionalPositiveNumberFromEnv,
    PRO_DAILY_QUOTA: optionalPositiveNumberFromEnv,
    PRO_MONTHLY_QUOTA: optionalPositiveNumberFromEnv,
    OPPORTUNITY_SCAN_PROVIDER: z.enum(['mock']).optional().default('mock'),
    OPPORTUNITY_SCAN_PER_DAY: z
      .string()
      .optional()
      .transform((value) => (value === undefined || value === '' ? 2 : Number(value)))
      .refine((value) => value === 1 || value === 2 || value === 24, {
        message: 'OPPORTUNITY_SCAN_PER_DAY 1, 2 veya 24 olmalıdır',
      }),
    OPPORTUNITY_SCAN_DAILY_CAP_USD: optionalPositiveNumberFromEnv,
    OPPORTUNITY_SCAN_MONTHLY_CAP_USD: optionalPositiveNumberFromEnv,
  })
  .superRefine((value, ctx) => {
    if (value.LLM_API_KEY_DEV === value.LLM_API_KEY_PROD) {
      ctx.addIssue({
        code: 'custom',
        message: 'Geliştirme ve üretim API anahtarları ayrı olmalıdır',
        path: ['LLM_API_KEY_DEV'],
      });
    }
    if (value.DEV_MONTHLY_SPEND_CAP_USD >= value.PROD_MONTHLY_SPEND_CAP_USD) {
      ctx.addIssue({
        code: 'custom',
        message: 'Geliştirme harcama tavanı üretim tavanından düşük olmalıdır',
        path: ['DEV_MONTHLY_SPEND_CAP_USD'],
      });
    }
    if (value.APP_ENV === 'development' && value.PAID_FEATURES_ENABLED) {
      ctx.addIssue({
        code: 'custom',
        message: 'Geliştirme ortamında ücretli özellikler varsayılan olarak kapalıdır',
        path: ['PAID_FEATURES_ENABLED'],
      });
    }
  });

export type AppEnv = z.infer<typeof envSchema>;

export class EnvValidationError extends Error {
  readonly missing: string[];

  constructor(message: string, missing: string[]) {
    super(message);
    this.name = 'EnvValidationError';
    this.missing = missing;
  }
}

export function loadEnv(raw: Record<string, string | undefined> = process.env): AppEnv {
  const parsed = envSchema.safeParse(raw);
  if (!parsed.success) {
    const missing = parsed.error.issues.map((issue) => {
      const path = issue.path.join('.') || 'env';
      return `${path}: ${issue.message}`;
    });
    throw new EnvValidationError(
      `Eksik veya geçersiz ortam değişkeni. Süreç durdu.\n${missing.join('\n')}`,
      missing,
    );
  }
  return parsed.data;
}
