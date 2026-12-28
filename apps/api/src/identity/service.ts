import {
  ACCESS_TOKEN_TTL_MS,
  ADMIN_REFRESH_TOKEN_TTL_MS,
  DELETION_GRACE_MS,
  GENERIC_AUTH_ERROR,
  TOTP_REJECTED,
  OTP_MAX_ATTEMPTS,
  OTP_MAX_SENDS,
  OTP_TTL_MS,
  REFRESH_TOKEN_TTL_MS,
  loginEmailSchema,
  normalizeUsername,
  otpRequestSchema,
  otpVerifySchema,
  passwordChangeSchema,
  phoneChangeConfirmSchema,
  profileUpdateSchema,
  refreshSchema,
  registerEmailSchema,
  unfreezeSchema,
  deleteRequestSchema,
  type DeclaredRole,
} from '@medsight/shared';
import { randomUUID } from 'node:crypto';
import {
  createOtpCode,
  createRecoveryCodes,
  buildTotpOtpauthUrl,
  createTotpSecret,
  hashPassword,
  hashToken,
  randomToken,
  safeEqual,
  verifyPassword,
  classifyTotp,
  verifyTotp,
} from './crypto.ts';
import { totpQrPngDataUrl } from './totp-qr.ts';
import type { IdentityStore } from './memory-store.ts';
import type { SmsAdapter } from './sms.ts';
import type { PublicProfile, SessionRecord, UserRecord } from './types.ts';

export class AuthError extends Error {
  readonly status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = 'AuthError';
    this.status = status;
  }
}

export type AuthTokens = {
  accessToken: string;
  refreshToken: string;
  accessExpiresAt: number;
  refreshExpiresAt: number;
};

export type IdentityService = ReturnType<typeof createIdentityService>;

export function createIdentityService(
  store: IdentityStore,
  sms: SmsAdapter,
  now: () => number = Date.now,
  hooks?: {
    beforeSms?: (phone: string) => Promise<void>;
    onAnonymized?: (userId: string) => void | Promise<void>;
    isActiveBranch?: (id: string) => boolean;
    isAcademicApproved?: (userId: string) => boolean;
    adminEmail?: string | undefined;
    onTotpFailure?: (event: { reason: 'code' | 'clock' | 'session'; actorPseudonym: string }) => void;
  },
) {
  const adminEmail = hooks?.adminEmail?.trim().toLowerCase() || undefined;
  const anonymizeListeners: Array<(userId: string) => void | Promise<void>> = [];

  function publicProfile(user: UserRecord): PublicProfile {
    return {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      declaredRole: user.declaredRole,
      role: user.role,
      branch: user.branch,
      classYear: user.classYear,
      status: user.status,
      totpEnabled: user.totpEnabled,
      academicApproved: hooks?.isAcademicApproved?.(user.id) ?? false,
      email: user.email,
      phone: user.phone,
    };
  }

  function applyOwnerAdmin(user: UserRecord): UserRecord {
    if (!adminEmail || !user.email || user.email !== adminEmail || !user.totpEnabled) {
      return user;
    }
    if (user.role === 'admin') return user;
    const next = { ...user, role: 'admin' as const };
    store.updateUser(next);
    return next;
  }
  function assertActiveBranch(id: string) {
    const allowed = hooks?.isActiveBranch ? hooks.isActiveBranch(id) : true;
    if (!allowed) {
      throw new AuthError('Branş seçilemedi');
    }
  }
  function issueSession(user: UserRecord, deviceId: string): AuthTokens {
    const accessToken = randomToken();
    const refreshToken = randomToken();
    const issuedAt = now();
    const session: SessionRecord = {
      id: randomUUID(),
      userId: user.id,
      deviceId,
      accessTokenHash: hashToken(accessToken),
      refreshTokenHash: hashToken(refreshToken),
      accessExpiresAt: issuedAt + ACCESS_TOKEN_TTL_MS,
      refreshExpiresAt: issuedAt + (user.role === 'admin' ? ADMIN_REFRESH_TOKEN_TTL_MS : REFRESH_TOKEN_TTL_MS),
      tokenVersion: user.tokenVersion,
      createdAt: issuedAt,
      revokedAt: null,
    };
    store.saveSession(session);
    return {
      accessToken,
      refreshToken,
      accessExpiresAt: session.accessExpiresAt,
      refreshExpiresAt: session.refreshExpiresAt,
    };
  }

  function revokeUserSessions(userId: string, exceptSessionId?: string) {
    const revokedAt = now();
    for (const session of store.listSessions(userId)) {
      if (session.id === exceptSessionId || session.revokedAt) continue;
      store.saveSession({ ...session, revokedAt });
    }
  }

  function requireUser(accessToken: string | undefined): { user: UserRecord; session: SessionRecord } {
    if (!accessToken) {
      throw new AuthError(GENERIC_AUTH_ERROR, 401);
    }
    const session = store.getSessionByAccessHash(hashToken(accessToken));
    if (!session || session.revokedAt || session.accessExpiresAt <= now()) {
      throw new AuthError(GENERIC_AUTH_ERROR, 401);
    }
    const user = store.getUserById(session.userId);
    if (!user || user.status === 'anonymized' || session.tokenVersion !== user.tokenVersion) {
      throw new AuthError(GENERIC_AUTH_ERROR, 401);
    }
    if (user.status === 'frozen') {
      throw new AuthError('Hesap dondurulmuş', 403);
    }
    return { user, session };
  }

  async function finalizeDeletionIfDue(user: UserRecord): Promise<UserRecord> {
    if (user.status !== 'pending_deletion' || user.deletionRequestedAt === null) {
      return user;
    }
    if (now() - user.deletionRequestedAt < DELETION_GRACE_MS) {
      return user;
    }
    const anonymized: UserRecord = {
      ...user,
      email: null,
      phone: null,
      displayName: 'Silinmiş hesap',
      username: `deleted_${user.id.slice(0, 8)}`,
      passwordHash: null,
      totpSecret: null,
      totpEnabled: false,
      recoveryCodeHashes: [],
      privateNotes: [],
      status: 'anonymized',
      tokenVersion: user.tokenVersion + 1,
    };
    store.updateUser(anonymized);
    revokeUserSessions(user.id);
    await hooks?.onAnonymized?.(user.id);
    for (const listener of anonymizeListeners) {
      await listener(user.id);
    }
    return anonymized;
  }

  return {
    store,
    sms,
    requireUser,
    publicProfile,

    async registerEmail(input: unknown) {
      const parsed = registerEmailSchema.parse(input);
      const username = normalizeUsername(parsed.username);
      if (!username) throw new AuthError('Kullanıcı adı geçersiz');
      assertActiveBranch(parsed.branch);
      const user: UserRecord = {
        id: randomUUID(),
        email: parsed.email.toLowerCase(),
        phone: null,
        username,
        displayName: parsed.displayName,
        passwordHash: await hashPassword(parsed.password),
        declaredRole: parsed.declaredRole,
        role: 'user',
        branch: parsed.branch,
        classYear: null,
        status: 'active',
        totpSecret: null,
        totpEnabled: false,
        recoveryCodeHashes: [],
        tokenVersion: 1,
        deletionRequestedAt: null,
        privateNotes: [],
        adultConfirmed: parsed.adultConfirmed === true,
        createdAt: now(),
      };
      if (!store.createUser(user)) {
        throw new AuthError('Kayıt tamamlanamadı');
      }
      return { profile: publicProfile(user), tokens: issueSession(user, parsed.deviceId) };
    },

    async loginEmail(input: unknown) {
      const parsed = loginEmailSchema.parse(input);
      const user = store.getUserByEmail(parsed.email.toLowerCase());
      const dummyHash = user?.passwordHash ?? '$argon2id$v=19$m=19456,t=2,p=1$c2FsdHNhbHQ$dGVzdHRlc3R0ZXN0dGVzdA';
      const passwordOk = user?.passwordHash ? await verifyPassword(parsed.password, user.passwordHash) : await verifyPassword(parsed.password, dummyHash);
      if (!user || !passwordOk) {
        throw new AuthError(GENERIC_AUTH_ERROR, 401);
      }
      const current = await finalizeDeletionIfDue(user);
      if (current.status === 'anonymized') {
        throw new AuthError(GENERIC_AUTH_ERROR, 401);
      }
      if (current.status === 'pending_deletion') {
        store.updateUser({ ...current, status: 'active', deletionRequestedAt: null });
      }
      const active = store.getUserById(current.id);
      if (!active) throw new AuthError(GENERIC_AUTH_ERROR, 401);
      if (active.status === 'frozen') {
        throw new AuthError('Hesap dondurulmuş', 403);
      }
      if (active.role === 'admin' && !active.totpEnabled) {
        throw new AuthError('Admin için 2FA zorunlu', 403);
      }
      if (active.totpEnabled) {
        const totpOk = Boolean(parsed.totp && active.totpSecret && verifyTotp(active.totpSecret, parsed.totp, now()));
        if (!totpOk && !(parsed.totp && consumeRecoveryCode(active, parsed.totp))) {
          throw new AuthError(GENERIC_AUTH_ERROR, 401);
        }
      }
      const promoted = applyOwnerAdmin(store.getUserById(active.id) ?? active);
      const knownDevice = store.listSessions(promoted.id).some((session) => session.deviceId === parsed.deviceId && !session.revokedAt);
      if (!knownDevice && store.listSessions(promoted.id).some((session) => !session.revokedAt)) {
        revokeUserSessions(promoted.id);
      }
      return { profile: publicProfile(promoted), tokens: issueSession(promoted, parsed.deviceId) };
    },

    async requestOtp(input: unknown) {
      const parsed = otpRequestSchema.parse(input);
      const existing = store.getOtp(parsed.phone);
      const sends = (existing?.sends ?? 0) + 1;
      if (sends > OTP_MAX_SENDS) {
        throw new AuthError('OTP gönderim sınırı aşıldı', 429);
      }
      const code = createOtpCode();
      store.saveOtp({
        phone: parsed.phone,
        codeHash: hashToken(code),
        expiresAt: now() + OTP_TTL_MS,
        attempts: 0,
        sends,
        consumedAt: null,
      });
      if (hooks?.beforeSms) {
        await hooks.beforeSms(parsed.phone);
      }
      await sms.sendOtp(parsed.phone, code);
      return { sent: true };
    },

    async verifyOtp(input: unknown) {
      const parsed = otpVerifySchema.parse(input);
      const otp = store.getOtp(parsed.phone);
      if (!otp || otp.consumedAt || otp.expiresAt <= now()) {
        throw new AuthError(GENERIC_AUTH_ERROR, 401);
      }
      if (otp.attempts >= OTP_MAX_ATTEMPTS) {
        throw new AuthError('OTP deneme sınırı aşıldı', 429);
      }
      if (otp.codeHash !== hashToken(parsed.code)) {
        store.saveOtp({ ...otp, attempts: otp.attempts + 1 });
        throw new AuthError(GENERIC_AUTH_ERROR, 401);
      }
      store.saveOtp({ ...otp, consumedAt: now() });
      let user = store.getUserByPhone(parsed.phone);
      if (!user) {
        const username = parsed.username ? normalizeUsername(parsed.username) : null;
        if (!username || !parsed.displayName || !parsed.declaredRole || !parsed.branch || parsed.adultConfirmed !== true) {
          throw new AuthError('Kayıt için kullanıcı adı, rol, branş ve yaş onayı gerekli');
        }
        assertActiveBranch(parsed.branch);
        user = {
          id: randomUUID(),
          email: null,
          phone: parsed.phone,
          username,
          displayName: parsed.displayName,
          passwordHash: null,
          declaredRole: parsed.declaredRole,
          role: 'user',
          branch: parsed.branch,
          classYear: null,
          status: 'active',
          totpSecret: null,
          totpEnabled: false,
          recoveryCodeHashes: [],
          tokenVersion: 1,
          deletionRequestedAt: null,
          privateNotes: [],
          adultConfirmed: parsed.adultConfirmed === true,
          createdAt: now(),
        };
        if (!store.createUser(user)) {
          throw new AuthError('Kayıt tamamlanamadı');
        }
      } else {
        user = await finalizeDeletionIfDue(user);
        if (user.status === 'pending_deletion') {
          store.updateUser({ ...user, status: 'active', deletionRequestedAt: null });
          user = store.getUserById(user.id) ?? user;
        }
        if (user.status === 'anonymized') {
          throw new AuthError(GENERIC_AUTH_ERROR, 401);
        }
        if (user.status === 'frozen') {
          throw new AuthError('Hesap dondurulmuş', 403);
        }
        if (user.role === 'admin' && !user.totpEnabled) {
          throw new AuthError('Admin için 2FA zorunlu', 403);
        }
      }
      return { profile: publicProfile(user), tokens: issueSession(user, parsed.deviceId) };
    },

    refresh(input: unknown) {
      const parsed = refreshSchema.parse(input);
      if (!parsed.refreshToken) throw new AuthError(GENERIC_AUTH_ERROR, 401);
      const session = store.getSessionByRefreshHash(hashToken(parsed.refreshToken));
      if (!session || session.revokedAt || session.refreshExpiresAt <= now()) {
        throw new AuthError(GENERIC_AUTH_ERROR, 401);
      }
      const user = store.getUserById(session.userId);
      if (!user || session.tokenVersion !== user.tokenVersion) {
        throw new AuthError(GENERIC_AUTH_ERROR, 401);
      }
      const latest = store.getSessionByRefreshHash(hashToken(parsed.refreshToken));
      if (!latest || latest.revokedAt) {
        throw new AuthError(GENERIC_AUTH_ERROR, 401);
      }
      store.saveSession({ ...latest, revokedAt: now() });
      return { profile: publicProfile(user), tokens: issueSession(user, parsed.deviceId) };
    },

    me(accessToken: string | undefined) {
      const { user } = requireUser(accessToken);
      return publicProfile(user);
    },

    updateProfile(accessToken: string | undefined, input: unknown) {
      const { user } = requireUser(accessToken);
      const parsed = profileUpdateSchema.parse(input);
      const next = { ...user };
      if (parsed.displayName) next.displayName = parsed.displayName;
      if (parsed.declaredRole) next.declaredRole = parsed.declaredRole as DeclaredRole;
      if (parsed.branch) {
        assertActiveBranch(parsed.branch);
        next.branch = parsed.branch;
      }
      if (parsed.classYear) next.classYear = parsed.classYear;
      if (parsed.username) {
        const username = normalizeUsername(parsed.username);
        if (!username) throw new AuthError('Kullanıcı adı geçersiz');
        next.username = username;
      }
      try {
        store.updateUser(next);
      } catch {
        throw new AuthError('Kayıt tamamlanamadı');
      }
      return publicProfile(next);
    },

    listSessions(accessToken: string | undefined) {
      const { user, session } = requireUser(accessToken);
      return store.listSessions(user.id).map((item) => ({
        id: item.id,
        deviceId: item.deviceId,
        createdAt: item.createdAt,
        current: item.id === session.id,
        revoked: Boolean(item.revokedAt),
      }));
    },

    revokeSession(accessToken: string | undefined, sessionId: string) {
      const { user } = requireUser(accessToken);
      const target = store.listSessions(user.id).find((item) => item.id === sessionId);
      if (!target) throw new AuthError('Oturum bulunamadı', 404);
      store.saveSession({ ...target, revokedAt: now() });
      return { revoked: true };
    },

    logout(accessToken: string | undefined) {
      const { session } = requireUser(accessToken);
      store.saveSession({ ...session, revokedAt: now() });
      return { ok: true };
    },

    logoutAll(accessToken: string | undefined) {
      const { user } = requireUser(accessToken);
      revokeUserSessions(user.id);
      return { ok: true };
    },

    async changePassword(accessToken: string | undefined, input: unknown) {
      const { user, session } = requireUser(accessToken);
      const parsed = passwordChangeSchema.parse(input);
      if (!user.passwordHash || !(await verifyPassword(parsed.currentPassword, user.passwordHash))) {
        throw new AuthError(GENERIC_AUTH_ERROR, 401);
      }
      const next = {
        ...user,
        passwordHash: await hashPassword(parsed.newPassword),
        tokenVersion: user.tokenVersion + 1,
      };
      store.updateUser(next);
      revokeUserSessions(user.id);
      return { profile: publicProfile(next), tokens: issueSession(next, session.deviceId) };
    },

    setupTotp(accessToken: string | undefined) {
      const { user } = requireUser(accessToken);
      if (user.totpEnabled) {
        throw new AuthError('2FA zaten kurulu', 409);
      }
      const secret = createTotpSecret();
      store.updateUser({ ...user, totpSecret: secret, totpEnabled: false });
      const accountName = user.email ?? user.username;
      const otpauthUrl = buildTotpOtpauthUrl(accountName, secret);
      return { secret, otpauthUrl, qrDataUrl: totpQrPngDataUrl(otpauthUrl) };
    },

    async enableTotp(accessToken: string | undefined, code: string) {
      let user: UserRecord;
      let session: SessionRecord;
      try {
        ({ user, session } = requireUser(accessToken));
      } catch (error) {
        hooks?.onTotpFailure?.({ reason: 'session', actorPseudonym: 'anon' });
        throw error;
      }
      const verdict = user.totpSecret ? classifyTotp(user.totpSecret, code, now()) : 'code';
      if (verdict !== 'ok') {
        hooks?.onTotpFailure?.({ reason: verdict, actorPseudonym: user.id.slice(-6) });
        throw new AuthError(TOTP_REJECTED, 401);
      }
      const recovery = createRecoveryCodes();
      const next = {
        ...user,
        totpEnabled: true,
        recoveryCodeHashes: recovery.map((item) => hashToken(item)),
        tokenVersion: user.tokenVersion + 1,
      };
      store.updateUser(next);
      const promoted = applyOwnerAdmin(next);
      revokeUserSessions(user.id);
      return { recoveryCodes: recovery, tokens: issueSession(promoted, session.deviceId), profile: publicProfile(promoted) };
    },

    freeze(accessToken: string | undefined) {
      const { user } = requireUser(accessToken);
      store.updateUser({ ...user, status: 'frozen' });
      revokeUserSessions(user.id);
      return { status: 'frozen' as const };
    },

    async unfreeze(input: unknown) {
      const parsed = unfreezeSchema.parse(input);
      const user = store.getUserByEmail(parsed.email.toLowerCase());
      if (!user?.passwordHash || !(await verifyPassword(parsed.password, user.passwordHash))) {
        throw new AuthError(GENERIC_AUTH_ERROR, 401);
      }
      if (user.status !== 'frozen') {
        throw new AuthError('Hesap dondurulmamış');
      }
      if (user.role === 'admin' && !user.totpEnabled) {
        throw new AuthError('Admin için 2FA zorunlu', 403);
      }
      if (user.totpEnabled) {
        const totpOk = Boolean(parsed.totp && user.totpSecret && verifyTotp(user.totpSecret, parsed.totp, now()));
        if (!totpOk && !(parsed.totp && consumeRecoveryCode(user, parsed.totp))) {
          throw new AuthError(GENERIC_AUTH_ERROR, 401);
        }
      }
      const next = { ...user, status: 'active' as const };
      store.updateUser(next);
      return { profile: publicProfile(next), tokens: issueSession(next, parsed.deviceId) };
    },

    async requestPhoneChange(accessToken: string | undefined, input: unknown) {
      requireUser(accessToken);
      const parsed = otpRequestSchema.parse(input);
      const existing = store.getOtp(parsed.phone);
      const sends = (existing?.sends ?? 0) + 1;
      if (sends > OTP_MAX_SENDS) {
        throw new AuthError('OTP gönderim sınırı aşıldı', 429);
      }
      const code = createOtpCode();
      store.saveOtp({
        phone: parsed.phone,
        codeHash: hashToken(code),
        expiresAt: now() + OTP_TTL_MS,
        attempts: 0,
        sends,
        consumedAt: null,
      });
      if (hooks?.beforeSms) {
        await hooks.beforeSms(parsed.phone);
      }
      await sms.sendOtp(parsed.phone, code);
      return { sent: true };
    },

    async confirmPhoneChange(accessToken: string | undefined, input: unknown) {
      const { user, session } = requireUser(accessToken);
      const parsed = phoneChangeConfirmSchema.parse(input);
      const otp = store.getOtp(parsed.phone);
      if (!otp || otp.consumedAt || otp.expiresAt <= now()) {
        throw new AuthError(GENERIC_AUTH_ERROR, 401);
      }
      if (otp.attempts >= OTP_MAX_ATTEMPTS) {
        throw new AuthError('OTP deneme sınırı aşıldı', 429);
      }
      if (otp.codeHash !== hashToken(parsed.code)) {
        store.saveOtp({ ...otp, attempts: otp.attempts + 1 });
        throw new AuthError(GENERIC_AUTH_ERROR, 401);
      }
      store.saveOtp({ ...otp, consumedAt: now() });
      const taken = store.getUserByPhone(parsed.phone);
      if (taken && taken.id !== user.id) {
        throw new AuthError('Kayıt tamamlanamadı');
      }
      const next = {
        ...user,
        phone: parsed.phone,
        tokenVersion: user.tokenVersion + 1,
      };
      store.updateUser(next);
      revokeUserSessions(user.id);
      return { profile: publicProfile(next), tokens: issueSession(next, session.deviceId) };
    },

    requestDeletion(accessToken: string | undefined, input: unknown) {
      deleteRequestSchema.parse(input);
      const { user } = requireUser(accessToken);
      store.updateUser({
        ...user,
        status: 'pending_deletion',
        deletionRequestedAt: now(),
      });
      return {
        status: 'pending_deletion' as const,
        graceDays: 30,
        restoreHint: '30 gün içinde giriş yaparak silmeyi iptal edebilirsiniz.',
      };
    },

    addPrivateNote(accessToken: string | undefined, note: string) {
      const { user } = requireUser(accessToken);
      store.updateUser({ ...user, privateNotes: [...user.privateNotes, note] });
      return { count: user.privateNotes.length + 1 };
    },

    async anonymizeDueAccounts() {
      for (const user of store.listUsers()) {
        await finalizeDeletionIfDue(user);
      }
    },

    promoteAdmin(userId: string) {
      const user = store.getUserById(userId);
      if (!user) throw new AuthError('Kullanıcı yok', 404);
      if (!user.totpEnabled) {
        throw new AuthError('Admin için 2FA zorunlu', 403);
      }
      store.updateUser({ ...user, role: 'admin' });
    },

    syncOwnerAdmin() {
      for (const user of store.listUsers()) {
        applyOwnerAdmin(user);
      }
    },

    seedPrivateNote(userId: string, note: string) {
      const user = store.getUserById(userId);
      if (!user) return;
      store.updateUser({ ...user, privateNotes: [...user.privateNotes, note] });
    },

    addAnonymizeListener(listener: (userId: string) => void | Promise<void>) {
      anonymizeListeners.push(listener);
    },
  };

  function consumeRecoveryCode(user: UserRecord, code: string): boolean {
    const hashed = hashToken(code.trim().toLowerCase());
    const index = user.recoveryCodeHashes.findIndex((item) => safeEqual(item, hashed));
    if (index < 0) return false;
    const nextHashes = user.recoveryCodeHashes.filter((_, itemIndex) => itemIndex !== index);
    store.updateUser({ ...user, recoveryCodeHashes: nextHashes });
    return true;
  }
}
