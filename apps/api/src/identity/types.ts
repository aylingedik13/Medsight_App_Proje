import type { AccountRole, DeclaredRole, ProfileBranch } from '@medsight/shared';

export type AccountStatus = 'active' | 'frozen' | 'pending_deletion' | 'anonymized';

export type UserRecord = {
  id: string;
  email: string | null;
  phone: string | null;
  username: string;
  displayName: string;
  passwordHash: string | null;
  declaredRole: DeclaredRole;
  role: AccountRole;
  branch: ProfileBranch;
  classYear: number | null;
  status: AccountStatus;
  totpSecret: string | null;
  totpEnabled: boolean;
  recoveryCodeHashes: string[];
  tokenVersion: number;
  deletionRequestedAt: number | null;
  privateNotes: string[];
  adultConfirmed: boolean;
  createdAt: number;
};

export type SessionRecord = {
  id: string;
  userId: string;
  deviceId: string;
  accessTokenHash: string;
  refreshTokenHash: string;
  accessExpiresAt: number;
  refreshExpiresAt: number;
  tokenVersion: number;
  createdAt: number;
  revokedAt: number | null;
};

export type OtpRecord = {
  phone: string;
  codeHash: string;
  expiresAt: number;
  attempts: number;
  sends: number;
  consumedAt: number | null;
};

export type PublicProfile = {
  id: string;
  username: string;
  displayName: string;
  declaredRole: DeclaredRole;
  role: AccountRole;
  branch: ProfileBranch;
  classYear: number | null;
  status: AccountStatus;
  totpEnabled: boolean;
  academicApproved: boolean;
  email: string | null;
  phone: string | null;
};
