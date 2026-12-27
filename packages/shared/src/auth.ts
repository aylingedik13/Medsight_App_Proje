import { z } from 'zod';
import { branchIdSchema } from './branches.ts';

export const RESERVED_USERNAMES = ['admin', 'sigi', 'medsight', 'support', 'root'] as const;

export type ProfileBranch = string;

export const declaredRoles = ['student', 'worker', 'enthusiast'] as const;
export type DeclaredRole = (typeof declaredRoles)[number];

export const accountRoles = ['user', 'admin'] as const;
export type AccountRole = (typeof accountRoles)[number];

export const ACCESS_TOKEN_TTL_MS = 15 * 60 * 1000;
export const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const ADMIN_REFRESH_TOKEN_TTL_MS = 12 * 60 * 60 * 1000;
export const OTP_TTL_MS = 5 * 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_MAX_SENDS = 3;
export const DELETION_GRACE_MS = 30 * 24 * 60 * 60 * 1000;

export const GENERIC_AUTH_ERROR = 'Giriş bilgileri doğrulanamadı';
export const TOTP_REJECTED = 'totp_rejected';

const asciiUsername = /^[A-Za-z0-9_]{3,20}$/;

export function normalizeUsername(raw: string): string | null {
  const trimmed = raw.trim().replace(/^@/, '');
  if (!asciiUsername.test(trimmed)) {
    return null;
  }
  return trimmed.toLowerCase();
}

export function isReservedUsername(normalized: string): boolean {
  return (RESERVED_USERNAMES as readonly string[]).includes(normalized);
}

export const usernameSchema = z
  .string()
  .trim()
  .refine((value) => normalizeUsername(value) !== null, {
    message: 'Kullanıcı adı yalnızca ASCII harf, rakam ve alt çizgi içerebilir',
  })
  .refine((value) => {
    const normalized = normalizeUsername(value);
    return normalized !== null && !isReservedUsername(normalized);
  }, {
    message: 'Bu kullanıcı adı kullanılamaz',
  });

export const registerEmailSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(10).max(128),
  username: usernameSchema,
  displayName: z.string().trim().min(2).max(80),
  declaredRole: z.enum(declaredRoles),
  branch: branchIdSchema,
  adultConfirmed: z.literal(true),
  deviceId: z.string().trim().min(8).max(80),
});

export const loginEmailSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1).max(128),
  deviceId: z.string().trim().min(8).max(80),
  totp: z.string().trim().min(6).max(12).optional(),
});

export const otpRequestSchema = z.object({
  phone: z.string().trim().regex(/^\+?[0-9]{10,15}$/),
});

export const otpVerifySchema = z.object({
  phone: z.string().trim().regex(/^\+?[0-9]{10,15}$/),
  code: z.string().trim().regex(/^[0-9]{6}$/),
  deviceId: z.string().trim().min(8).max(80),
  username: usernameSchema.optional(),
  displayName: z.string().trim().min(2).max(80).optional(),
  declaredRole: z.enum(declaredRoles).optional(),
  branch: branchIdSchema.optional(),
  adultConfirmed: z.literal(true).optional(),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(16).optional(),
  deviceId: z.string().trim().min(8).max(80),
});

export const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(10).max(128),
});

export const profileUpdateSchema = z.object({
  displayName: z.string().trim().min(2).max(80).optional(),
  username: usernameSchema.optional(),
  declaredRole: z.enum(declaredRoles).optional(),
  branch: branchIdSchema.optional(),
  classYear: z.number().int().min(1).max(8).optional(),
});

export const deleteRequestSchema = z.object({
  confirmed: z.literal(true),
  acknowledgeGraceDays: z.literal(30),
});

export const totpEnableSchema = z.object({
  code: z.string().trim().regex(/^[0-9]{6}$/),
});

export const totpSetupResponseSchema = z.object({
  secret: z.string().regex(/^[A-Z2-7]{32}$/),
  otpauthUrl: z.string().startsWith('otpauth://totp/'),
  qrDataUrl: z.string().startsWith('data:image/png;base64,'),
});

export const unfreezeSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1).max(128),
  deviceId: z.string().trim().min(8).max(80),
  totp: z.string().trim().min(6).max(12).optional(),
});

export const sessionParamsSchema = z.object({
  id: z.string().uuid(),
});

export const phoneChangeConfirmSchema = z.object({
  phone: z.string().trim().regex(/^\+?[0-9]{10,15}$/),
  code: z.string().trim().regex(/^[0-9]{6}$/),
});

export const publicProfileSchema = z.object({
  id: z.string().min(1),
  username: z.string().min(3),
  displayName: z.string().min(2),
  declaredRole: z.enum(declaredRoles),
  role: z.enum(accountRoles),
  branch: branchIdSchema,
  classYear: z.number().int().nullable(),
  status: z.enum(['active', 'frozen', 'pending_deletion', 'anonymized']),
  totpEnabled: z.boolean(),
  academicApproved: z.boolean(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
});

export const authTokensSchema = z.object({
  accessToken: z.string().min(16),
  refreshToken: z.string().min(16),
  accessExpiresAt: z.number(),
  refreshExpiresAt: z.number(),
});

export const authSuccessSchema = z.object({
  profile: publicProfileSchema,
  tokens: authTokensSchema,
});

export type RegisterEmailInput = z.infer<typeof registerEmailSchema>;
export type LoginEmailInput = z.infer<typeof loginEmailSchema>;
export type PublicProfileDto = z.infer<typeof publicProfileSchema>;
export type AuthSuccess = z.infer<typeof authSuccessSchema>;
