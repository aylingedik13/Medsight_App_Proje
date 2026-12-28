import type { DmSettings } from '@medsight/shared';
import type { DmMediaRecord, DmMessageRecord, DmReportRecord, DmStore, DmThreadRecord } from './store.ts';

function pairKey(a: string, b: string): string {
  return a < b ? `${a}:${b}` : `${b}:${a}`;
}

export function createMemoryDmStore(): DmStore {
  const threads = new Map<string, DmThreadRecord>();
  const messages = new Map<string, DmMessageRecord>();
  const mutes = new Set<string>();
  const restricts = new Set<string>();
  const blocks = new Set<string>();
  const reads = new Map<string, number>();
  const settings = new Map<string, Omit<DmSettings, 'schema_version'>>();
  const reports: DmReportRecord[] = [];
  const media = new Map<string, DmMediaRecord>();

  return {
    async listThreads() {
      return [...threads.values()].map((thread) => ({ ...thread }));
    },
    async getThread(id) {
      const thread = threads.get(id);
      return thread ? { ...thread } : undefined;
    },
    async getThreadByPair(userLow, userHigh) {
      const key = pairKey(userLow, userHigh);
      const thread = [...threads.values()].find((item) => pairKey(item.userLow, item.userHigh) === key);
      return thread ? { ...thread } : undefined;
    },
    async saveThread(thread) {
      threads.set(thread.id, { ...thread });
    },
    async deleteThread(id) {
      threads.delete(id);
      for (const [messageId, message] of messages) {
        if (message.threadId === id) messages.delete(messageId);
      }
    },
    async listMessages(threadId) {
      return [...messages.values()]
        .filter((item) => (threadId ? item.threadId === threadId : true))
        .map((item) => ({ ...item, deletedFor: [...item.deletedFor], blob: { ...item.blob } }));
    },
    async getMessage(id) {
      const item = messages.get(id);
      return item ? { ...item, deletedFor: [...item.deletedFor], blob: { ...item.blob } } : undefined;
    },
    async saveMessage(message) {
      messages.set(message.id, { ...message, deletedFor: [...message.deletedFor], blob: { ...message.blob } });
    },
    async hideMessage(messageId, userId) {
      const item = messages.get(messageId);
      if (!item) return;
      if (!item.deletedFor.includes(userId)) item.deletedFor.push(userId);
    },
    async deleteMessagesBefore(cutoff) {
      for (const [id, item] of messages) {
        if (item.createdAt < cutoff) messages.delete(id);
      }
    },
    async isMuted(userId, threadId) {
      return mutes.has(`${userId}:${threadId}`);
    },
    async setMuted(userId, threadId, muted) {
      const key = `${userId}:${threadId}`;
      if (muted) mutes.add(key);
      else mutes.delete(key);
    },
    async isRestricted(ownerId, otherId) {
      return restricts.has(`${ownerId}:${otherId}`);
    },
    async listRestricted(ownerId) {
      return [...restricts].filter((key) => key.startsWith(`${ownerId}:`)).map((key) => key.slice(ownerId.length + 1));
    },
    async setRestricted(ownerId, otherId) {
      restricts.add(`${ownerId}:${otherId}`);
    },
    async isBlocked(ownerId, otherId) {
      return blocks.has(`${ownerId}:${otherId}`);
    },
    async listBlocked(ownerId) {
      return [...blocks].filter((key) => key.startsWith(`${ownerId}:`)).map((key) => key.slice(ownerId.length + 1));
    },
    async setBlocked(ownerId, otherId) {
      blocks.add(`${ownerId}:${otherId}`);
    },
    async clearBlocked(ownerId, otherId) {
      blocks.delete(`${ownerId}:${otherId}`);
    },
    async getReadAt(threadId, userId) {
      return reads.get(`${threadId}:${userId}`) ?? 0;
    },
    async setReadAt(threadId, userId, readAt) {
      reads.set(`${threadId}:${userId}`, readAt);
    },
    async getSettings(userId) {
      const value = settings.get(userId);
      return value ? { ...value } : undefined;
    },
    async saveSettings(userId, value) {
      settings.set(userId, { ...value });
    },
    async hasReport(reporter, threadId, messageId) {
      return reports.some(
        (item) => item.reporter === reporter && item.threadId === threadId && item.messageId === messageId,
      );
    },
    async saveReport(report) {
      reports.push({ ...report });
    },
    async listReports() {
      return reports.map((item) => ({ ...item }));
    },
    async getReport(id) {
      const item = reports.find((report) => report.id === id);
      return item ? { ...item } : undefined;
    },
    async listCiphertexts() {
      return [...messages.values()].map((item) => item.blob.cipher);
    },
    async saveMedia(record) {
      media.set(record.id, { ...record, blob: { ...record.blob } });
    },
    async getMedia(id) {
      const item = media.get(id);
      return item ? { ...item, blob: { ...item.blob } } : undefined;
    },
    async countMediaSince(ownerId, since) {
      return [...media.values()].filter((item) => item.ownerId === ownerId && item.createdAt >= since).length;
    },
    async deleteByOwner(userId) {
      for (const thread of [...threads.values()]) {
        if (thread.userLow === userId || thread.userHigh === userId) {
          threads.delete(thread.id);
          for (const [messageId, message] of messages) {
            if (message.threadId === thread.id) messages.delete(messageId);
          }
          for (const [mediaId, item] of media) {
            if (item.threadId === thread.id) media.delete(mediaId);
          }
        }
      }
      for (const [mediaId, item] of media) {
        if (item.ownerId === userId) media.delete(mediaId);
      }
      settings.delete(userId);
      for (const key of [...mutes]) {
        if (key.startsWith(`${userId}:`)) mutes.delete(key);
      }
      for (const key of [...restricts]) {
        if (key.startsWith(`${userId}:`) || key.endsWith(`:${userId}`)) restricts.delete(key);
      }
      for (const key of [...blocks]) {
        if (key.startsWith(`${userId}:`) || key.endsWith(`:${userId}`)) blocks.delete(key);
      }
    },
  };
}
