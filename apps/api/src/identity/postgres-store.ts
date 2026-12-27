import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type pg from 'pg';
import { createMemoryStore, type IdentityStore } from './memory-store.ts';
import type { AccountStatus, OtpRecord, SessionRecord, UserRecord } from './types.ts';
import type { AccountRole, DeclaredRole, ProfileBranch } from '@medsight/shared';

export type PersistentIdentityStore = IdentityStore & {
  flush: () => Promise<void>;
};

type UserRow = {
  id: string;
  email: string | null;
  phone: string | null;
  username: string;
  display_name: string;
  password_hash: string | null;
  declared_role: string;
  role: string;
  branch: string;
  class_year: number | null;
  status: string;
  totp_secret: string | null;
  totp_enabled: boolean;
  recovery_code_hashes: string;
  private_notes: string;
  token_version: number;
  deletion_requested_at: Date | null;
  adult_confirmed: boolean;
  created_at: Date;
};

type SessionRow = {
  id: string;
  user_id: string;
  device_id: string;
  access_token_hash: string;
  refresh_token_hash: string;
  access_expires_at: Date;
  refresh_expires_at: Date;
  token_version: number;
  created_at: Date;
  revoked_at: Date | null;
};

type OtpRow = {
  phone: string;
  code_hash: string;
  expires_at: Date;
  attempts: number;
  sends: number;
  consumed_at: Date | null;
};

export async function ensureIdentitySchema(pool: pg.Pool): Promise<void> {
  const migrationPath = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    '../../prisma/migrations/0009_identity/migration.sql',
  );
  const sql = await readFile(migrationPath, 'utf8');
  await pool.query(sql);
  await pool.query('ALTER TABLE "user_accounts" ADD COLUMN IF NOT EXISTS "adult_confirmed" BOOLEAN NOT NULL DEFAULT true');
}

export async function createPostgresStore(pool: pg.Pool): Promise<PersistentIdentityStore> {
  await ensureIdentitySchema(pool);
  const memory = createMemoryStore();
  const pending: Array<Promise<void>> = [];

  const users = await pool.query<UserRow>('SELECT * FROM user_accounts');
  for (const row of users.rows) {
    memory.createUser(userFromRow(row));
  }
  const sessions = await pool.query<SessionRow>('SELECT * FROM auth_sessions');
  for (const row of sessions.rows) {
    memory.saveSession(sessionFromRow(row));
  }
  const otps = await pool.query<OtpRow>('SELECT * FROM auth_otps');
  for (const row of otps.rows) {
    memory.saveOtp(otpFromRow(row));
  }

  function enqueue(work: Promise<void>) {
    pending.push(
      work.catch(() => {
        throw new Error('Kimlik deposu yazılamadı');
      }),
    );
  }

  return {
    createUser(user) {
      const created = memory.createUser(user);
      if (created) enqueue(upsertUser(pool, user));
      return created;
    },
    getUserById(id) {
      return memory.getUserById(id);
    },
    getUserByEmail(email) {
      return memory.getUserByEmail(email);
    },
    getUserByPhone(phone) {
      return memory.getUserByPhone(phone);
    },
    getUserByUsername(username) {
      return memory.getUserByUsername(username);
    },
    updateUser(user) {
      memory.updateUser(user);
      enqueue(upsertUser(pool, user));
    },
    listUsers() {
      return memory.listUsers();
    },
    saveSession(session) {
      memory.saveSession(session);
      enqueue(upsertSession(pool, session));
    },
    getSessionByAccessHash(hash) {
      return memory.getSessionByAccessHash(hash);
    },
    getSessionByRefreshHash(hash) {
      return memory.getSessionByRefreshHash(hash);
    },
    listSessions(userId) {
      return memory.listSessions(userId);
    },
    saveOtp(otp) {
      memory.saveOtp(otp);
      enqueue(upsertOtp(pool, otp));
    },
    getOtp(phone) {
      return memory.getOtp(phone);
    },
    async flush() {
      const jobs = pending.splice(0);
      await Promise.all(jobs);
    },
  };
}

async function upsertUser(pool: pg.Pool, user: UserRecord): Promise<void> {
  await pool.query(
    `INSERT INTO user_accounts (
      id, email, phone, username, display_name, password_hash, declared_role, role, branch,
      class_year, status, totp_secret, totp_enabled, recovery_code_hashes, private_notes,
      token_version, deletion_requested_at, adult_confirmed, created_at
    ) VALUES (
      $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19
    )
    ON CONFLICT (id) DO UPDATE SET
      email = EXCLUDED.email,
      phone = EXCLUDED.phone,
      username = EXCLUDED.username,
      display_name = EXCLUDED.display_name,
      password_hash = EXCLUDED.password_hash,
      declared_role = EXCLUDED.declared_role,
      role = EXCLUDED.role,
      branch = EXCLUDED.branch,
      class_year = EXCLUDED.class_year,
      status = EXCLUDED.status,
      totp_secret = EXCLUDED.totp_secret,
      totp_enabled = EXCLUDED.totp_enabled,
      recovery_code_hashes = EXCLUDED.recovery_code_hashes,
      private_notes = EXCLUDED.private_notes,
      token_version = EXCLUDED.token_version,
      deletion_requested_at = EXCLUDED.deletion_requested_at,
      adult_confirmed = EXCLUDED.adult_confirmed`,
    [
      user.id,
      user.email,
      user.phone,
      user.username,
      user.displayName,
      user.passwordHash,
      user.declaredRole,
      user.role,
      user.branch,
      user.classYear,
      user.status,
      user.totpSecret,
      user.totpEnabled,
      JSON.stringify(user.recoveryCodeHashes),
      JSON.stringify(user.privateNotes),
      user.tokenVersion,
      user.deletionRequestedAt ? new Date(user.deletionRequestedAt) : null,
      user.adultConfirmed,
      new Date(user.createdAt),
    ],
  );
}

async function upsertSession(pool: pg.Pool, session: SessionRecord): Promise<void> {
  await pool.query(
    `INSERT INTO auth_sessions (
      id, user_id, device_id, access_token_hash, refresh_token_hash,
      access_expires_at, refresh_expires_at, token_version, created_at, revoked_at
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
    ON CONFLICT (id) DO UPDATE SET
      access_token_hash = EXCLUDED.access_token_hash,
      refresh_token_hash = EXCLUDED.refresh_token_hash,
      access_expires_at = EXCLUDED.access_expires_at,
      refresh_expires_at = EXCLUDED.refresh_expires_at,
      token_version = EXCLUDED.token_version,
      revoked_at = EXCLUDED.revoked_at`,
    [
      session.id,
      session.userId,
      session.deviceId,
      session.accessTokenHash,
      session.refreshTokenHash,
      new Date(session.accessExpiresAt),
      new Date(session.refreshExpiresAt),
      session.tokenVersion,
      new Date(session.createdAt),
      session.revokedAt ? new Date(session.revokedAt) : null,
    ],
  );
}

async function upsertOtp(pool: pg.Pool, otp: OtpRecord): Promise<void> {
  await pool.query(
    `INSERT INTO auth_otps (phone, code_hash, expires_at, attempts, sends, consumed_at)
     VALUES ($1,$2,$3,$4,$5,$6)
     ON CONFLICT (phone) DO UPDATE SET
       code_hash = EXCLUDED.code_hash,
       expires_at = EXCLUDED.expires_at,
       attempts = EXCLUDED.attempts,
       sends = EXCLUDED.sends,
       consumed_at = EXCLUDED.consumed_at`,
    [
      otp.phone,
      otp.codeHash,
      new Date(otp.expiresAt),
      otp.attempts,
      otp.sends,
      otp.consumedAt ? new Date(otp.consumedAt) : null,
    ],
  );
}

function userFromRow(row: UserRow): UserRecord {
  return {
    id: row.id,
    email: row.email,
    phone: row.phone,
    username: row.username,
    displayName: row.display_name,
    passwordHash: row.password_hash,
    declaredRole: row.declared_role as DeclaredRole,
    role: row.role as AccountRole,
    branch: row.branch as ProfileBranch,
    classYear: row.class_year,
    status: row.status as AccountStatus,
    totpSecret: row.totp_secret,
    totpEnabled: row.totp_enabled,
    recoveryCodeHashes: parseStringArray(row.recovery_code_hashes),
    privateNotes: parseStringArray(row.private_notes),
    tokenVersion: row.token_version,
    deletionRequestedAt: row.deletion_requested_at ? row.deletion_requested_at.getTime() : null,
    adultConfirmed: row.adult_confirmed !== false,
    createdAt: row.created_at.getTime(),
  };
}

function sessionFromRow(row: SessionRow): SessionRecord {
  return {
    id: row.id,
    userId: row.user_id,
    deviceId: row.device_id,
    accessTokenHash: row.access_token_hash,
    refreshTokenHash: row.refresh_token_hash,
    accessExpiresAt: row.access_expires_at.getTime(),
    refreshExpiresAt: row.refresh_expires_at.getTime(),
    tokenVersion: row.token_version,
    createdAt: row.created_at.getTime(),
    revokedAt: row.revoked_at ? row.revoked_at.getTime() : null,
  };
}

function otpFromRow(row: OtpRow): OtpRecord {
  return {
    phone: row.phone,
    codeHash: row.code_hash,
    expiresAt: row.expires_at.getTime(),
    attempts: row.attempts,
    sends: row.sends,
    consumedAt: row.consumed_at ? row.consumed_at.getTime() : null,
  };
}

function parseStringArray(raw: string): string[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
}
