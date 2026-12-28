import type { DmSettings } from '@medsight/shared';
import type { EncryptedBlob } from './crypto.ts';

export type DmThreadRecord = {
  id: string;
  userLow: string;
  userHigh: string;
  status: 'request' | 'open';
  requestedBy: string;
  hidden: boolean;
  createdAt: number;
};

export type DmMessageRecord = {
  id: string;
  threadId: string;
  fromId: string;
  blob: EncryptedBlob;
  replyToId: string | null;
  createdAt: number;
  deletedFor: string[];
};

export type DmReportRecord = {
  id: string;
  threadId: string;
  messageId: string | null;
  mediaId: string | null;
  reporter: string;
  reason: string;
  createdAt: number;
};

export type DmMediaRecord = {
  id: string;
  ownerId: string;
  threadId: string;
  filename: string;
  mime: string;
  status: 'quarantine' | 'released' | 'rejected' | 'review';
  blob: EncryptedBlob;
  createdAt: number;
};

export type DmStore = {
  listThreads(): Promise<DmThreadRecord[]>;
  getThread(id: string): Promise<DmThreadRecord | undefined>;
  getThreadByPair(userLow: string, userHigh: string): Promise<DmThreadRecord | undefined>;
  saveThread(thread: DmThreadRecord): Promise<void>;
  deleteThread(id: string): Promise<void>;
  listMessages(threadId?: string): Promise<DmMessageRecord[]>;
  getMessage(id: string): Promise<DmMessageRecord | undefined>;
  saveMessage(message: DmMessageRecord): Promise<void>;
  hideMessage(messageId: string, userId: string): Promise<void>;
  deleteMessagesBefore(cutoff: number): Promise<void>;
  isMuted(userId: string, threadId: string): Promise<boolean>;
  setMuted(userId: string, threadId: string, muted: boolean): Promise<void>;
  isRestricted(ownerId: string, otherId: string): Promise<boolean>;
  listRestricted(ownerId: string): Promise<string[]>;
  setRestricted(ownerId: string, otherId: string): Promise<void>;
  isBlocked(ownerId: string, otherId: string): Promise<boolean>;
  listBlocked(ownerId: string): Promise<string[]>;
  setBlocked(ownerId: string, otherId: string): Promise<void>;
  clearBlocked(ownerId: string, otherId: string): Promise<void>;
  getReadAt(threadId: string, userId: string): Promise<number>;
  setReadAt(threadId: string, userId: string, readAt: number): Promise<void>;
  getSettings(userId: string): Promise<Omit<DmSettings, 'schema_version'> | undefined>;
  saveSettings(userId: string, settings: Omit<DmSettings, 'schema_version'>): Promise<void>;
  hasReport(reporter: string, threadId: string, messageId: string | null): Promise<boolean>;
  saveReport(report: DmReportRecord): Promise<void>;
  listReports(): Promise<DmReportRecord[]>;
  getReport(id: string): Promise<DmReportRecord | undefined>;
  listCiphertexts(): Promise<string[]>;
  saveMedia(media: DmMediaRecord): Promise<void>;
  getMedia(id: string): Promise<DmMediaRecord | undefined>;
  countMediaSince(ownerId: string, since: number): Promise<number>;
  deleteByOwner(userId: string): Promise<void>;
};
