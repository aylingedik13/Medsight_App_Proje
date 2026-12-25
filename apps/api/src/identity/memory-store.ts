import type { OtpRecord, SessionRecord, UserRecord } from './types.ts';

export type IdentityStore = {
  createUser: (user: UserRecord) => boolean;
  getUserById: (id: string) => UserRecord | undefined;
  getUserByEmail: (email: string) => UserRecord | undefined;
  getUserByPhone: (phone: string) => UserRecord | undefined;
  getUserByUsername: (username: string) => UserRecord | undefined;
  updateUser: (user: UserRecord) => void;
  listUsers: () => UserRecord[];
  saveSession: (session: SessionRecord) => void;
  getSessionByAccessHash: (hash: string) => SessionRecord | undefined;
  getSessionByRefreshHash: (hash: string) => SessionRecord | undefined;
  listSessions: (userId: string) => SessionRecord[];
  saveOtp: (otp: OtpRecord) => void;
  getOtp: (phone: string) => OtpRecord | undefined;
};

export function createMemoryStore(): IdentityStore {
  const users = new Map<string, UserRecord>();
  const emails = new Map<string, string>();
  const phones = new Map<string, string>();
  const usernames = new Map<string, string>();
  const sessions = new Map<string, SessionRecord>();
  const otps = new Map<string, OtpRecord>();

  return {
    createUser(user) {
      if (usernames.has(user.username)) {
        return false;
      }
      if (user.email && emails.has(user.email)) {
        return false;
      }
      if (user.phone && phones.has(user.phone)) {
        return false;
      }
      users.set(user.id, user);
      usernames.set(user.username, user.id);
      if (user.email) emails.set(user.email, user.id);
      if (user.phone) phones.set(user.phone, user.id);
      return true;
    },
    getUserById(id) {
      return users.get(id);
    },
    getUserByEmail(email) {
      const id = emails.get(email);
      return id ? users.get(id) : undefined;
    },
    getUserByPhone(phone) {
      const id = phones.get(phone);
      return id ? users.get(id) : undefined;
    },
    getUserByUsername(username) {
      const id = usernames.get(username);
      return id ? users.get(id) : undefined;
    },
    updateUser(user) {
      const previous = users.get(user.id);
      if (!previous) return;
      if (previous.username !== user.username) {
        if (usernames.has(user.username)) {
          throw new Error('USERNAME_TAKEN');
        }
        usernames.delete(previous.username);
        usernames.set(user.username, user.id);
      }
      if (previous.email !== user.email) {
        if (user.email && emails.has(user.email) && emails.get(user.email) !== user.id) {
          throw new Error('EMAIL_TAKEN');
        }
        if (previous.email) emails.delete(previous.email);
        if (user.email) emails.set(user.email, user.id);
      }
      if (previous.phone !== user.phone) {
        if (user.phone && phones.has(user.phone) && phones.get(user.phone) !== user.id) {
          throw new Error('PHONE_TAKEN');
        }
        if (previous.phone) phones.delete(previous.phone);
        if (user.phone) phones.set(user.phone, user.id);
      }
      users.set(user.id, user);
    },
    listUsers() {
      return [...users.values()];
    },
    saveSession(session) {
      sessions.set(session.id, session);
    },
    getSessionByAccessHash(hash) {
      return [...sessions.values()].find((session) => session.accessTokenHash === hash);
    },
    getSessionByRefreshHash(hash) {
      return [...sessions.values()].find((session) => session.refreshTokenHash === hash);
    },
    listSessions(userId) {
      return [...sessions.values()].filter((session) => session.userId === userId);
    },
    saveOtp(otp) {
      otps.set(otp.phone, otp);
    },
    getOtp(phone) {
      return otps.get(phone);
    },
  };
}
