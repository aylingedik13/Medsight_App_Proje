import {
  DM_ADULT_REQUIRED,
  DM_BLOCKED,
  DM_CARD_LICENSE,
  DM_MEDIA_DAILY,
  DM_MEDIA_DAILY_LIMIT,
  DM_MEDIA_DISABLED,
  DM_MEDIA_MAX_BYTES,
  DM_MEDIA_REQUEST,
  DM_MEDIA_SCAN,
  DM_MEDIA_SIZE,
  DM_MEDIA_TYPE,
  DM_MESSAGE_RATE_LIMIT,
  DM_MESSAGE_RATE_WINDOW_MS,
  DM_NEW_ACCOUNT_LIMIT,
  DM_NEW_ACCOUNT_MS,
  DM_NEW_ACCOUNT_REQUEST_LIMIT,
  DM_NEW_ACCOUNT_REQUEST_WINDOW_MS,
  DM_PAGE_SIZE,
  DM_RATE_LIMIT,
  DM_REQUEST_LIMIT,
  DM_REQUEST_PENDING,
  DM_REQUEST_RATE_LIMIT,
  DM_REQUEST_RATE_WINDOW_MS,
  DM_RETENTION_MS,
  DM_SCHEMA_VERSION,
  DM_SUSPICIOUS,
  DM_TYPING_TTL_MS,
  cardLicenseOk,
  defaultDmSettings,
  detectMimeFromMagic,
  dmAdminRestrictSchema,
  dmMediaMimes,
  dmMediaUploadSchema,
  dmOpenSchema,
  dmReportSchema,
  dmSendCardSchema,
  dmSendSchema,
  dmSettingsSchema,
  dmUserActionSchema,
  jpegHasExif,
  normalizeUsername,
  scanDmInappropriate,
  scanDmMalware,
  scanDmText,
  scanMarketPhotoPii,
  stripJpegExif,
  type DmCard,
} from '@medsight/shared';
import { randomUUID } from 'node:crypto';
import type { FeedService } from '../feed/service.ts';
import { AuthError, type IdentityService } from '../identity/service.ts';
import type { UserRecord } from '../identity/types.ts';
import type { AuditLog } from '../privacy/audit.ts';
import type { CostService } from '../privacy/cost-service.ts';
import { createMockFaceAdapter, type FaceAdapter } from '../privacy/faces.ts';
import { createMockOcrAdapter, type OcrAdapter } from '../privacy/ocr.ts';
import { pseudonymFor } from '../privacy/publish-gate.ts';
import { createUploadStore, decodeBase64, type UploadStore } from '../privacy/uploads.ts';
import {
  blobLooksEncrypted,
  decryptDmBytes,
  decryptDmText,
  deriveDmKey,
  encryptDmBytes,
  encryptDmText,
} from './crypto.ts';
import { createMemoryDmStore } from './memory-store.ts';
import type { DmMediaRecord, DmMessageRecord, DmStore, DmThreadRecord } from './store.ts';

type StoredPayload = {
  text: string;
  kind: 'text' | 'media' | 'card';
  mediaId?: string;
  scanStatus?: 'scanning' | 'ready' | 'blocked';
  card?: DmCard;
};

function encodePayload(payload: StoredPayload): string {
  return JSON.stringify(payload);
}

function decodePayload(plain: string): StoredPayload {
  try {
    const parsed: unknown = JSON.parse(plain);
    if (parsed && typeof parsed === 'object' && 'text' in parsed && typeof parsed.text === 'string') {
      const kind = 'kind' in parsed && (parsed.kind === 'media' || parsed.kind === 'card') ? parsed.kind : 'text';
      return {
        text: parsed.text,
        kind,
        ...('mediaId' in parsed && typeof parsed.mediaId === 'string' ? { mediaId: parsed.mediaId } : {}),
        ...('scanStatus' in parsed &&
        (parsed.scanStatus === 'scanning' || parsed.scanStatus === 'ready' || parsed.scanStatus === 'blocked')
          ? { scanStatus: parsed.scanStatus }
          : {}),
        ...('card' in parsed && parsed.card && typeof parsed.card === 'object' ? { card: parsed.card as DmCard } : {}),
      };
    }
  } catch {
    // Eski düz metin kayıtları olduğu gibi okunur.
  }
  return { text: plain, kind: 'text' };
}

export class DmError extends Error {
  readonly status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = 'DmError';
    this.status = status;
  }
}

function otherId(thread: DmThreadRecord, userId: string): string {
  return thread.userLow === userId ? thread.userHigh : thread.userLow;
}

export function createDmService(deps: {
  identity: IdentityService;
  feed: FeedService;
  audit: AuditLog;
  encryptionSecret: string;
  mediaEnabled?: boolean;
  now?: () => number;
  store?: DmStore;
  uploads?: UploadStore;
  ocr?: OcrAdapter;
  faces?: FaceAdapter;
  cost?: CostService;
}) {
  const now = deps.now ?? Date.now;
  const key = deriveDmKey(deps.encryptionSecret);
  const mediaEnabled = deps.mediaEnabled === true;
  const store = deps.store ?? createMemoryDmStore();
  const uploads = deps.uploads ?? createUploadStore(now);
  const ocr = deps.ocr ?? createMockOcrAdapter();
  const faces = deps.faces ?? createMockFaceAdapter();
  const typing = new Map<string, number>();
  const sendHits = new Map<string, number[]>();
  const requestHits = new Map<string, number[]>();

  function requireUser(accessToken: string | undefined): UserRecord {
    try {
      return deps.identity.requireUser(accessToken).user;
    } catch (error) {
      if (error instanceof AuthError) {
        throw new DmError(error.message, error.status);
      }
      throw error;
    }
  }

  function requireAdult(user: UserRecord) {
    if (user.adultConfirmed !== true) {
      throw new DmError(DM_ADULT_REQUIRED, 403);
    }
  }

  function requireAdmin(accessToken: string | undefined): UserRecord {
    const user = requireUser(accessToken);
    if (user.role !== 'admin' || !user.totpEnabled) {
      throw new DmError('Bu işlem için 2FA açık yönetici gerekir', 403);
    }
    return user;
  }

  async function settingsOf(userId: string) {
    return (await store.getSettings(userId)) ?? defaultDmSettings();
  }

  function prune(map: Map<string, number[]>, keyName: string, windowMs: number): number[] {
    const cutoff = now() - windowMs;
    const next = (map.get(keyName) ?? []).filter((at) => at > cutoff);
    map.set(keyName, next);
    return next;
  }

  function hit(map: Map<string, number[]>, keyName: string, limit: number, windowMs: number, message: string) {
    const current = prune(map, keyName, windowMs);
    if (current.length >= limit) {
      throw new DmError(message, 429);
    }
    current.push(now());
    map.set(keyName, current);
  }

  async function isBlocked(a: string, b: string): Promise<boolean> {
    return (
      (await store.isBlocked(a, b)) ||
      (await store.isBlocked(b, a)) ||
      deps.feed.isBlockedEitherWay(a, b)
    );
  }

  async function expireOld() {
    await store.deleteMessagesBefore(now() - DM_RETENTION_MS);
  }

  function publicPeer(userId: string) {
    const user = deps.identity.store.getUserById(userId);
    if (!user || user.status === 'anonymized') {
      return { id: userId, username: '', displayName: '', deleted: true, branch: '', classYear: null as number | null };
    }
    return {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      deleted: false,
      branch: user.branch,
      classYear: user.classYear,
    };
  }

  async function threadFor(userId: string, threadId: string): Promise<DmThreadRecord> {
    const thread = await store.getThread(threadId);
    if (!thread || (thread.userLow !== userId && thread.userHigh !== userId)) {
      throw new DmError('Sohbet bulunamadı', 404);
    }
    return thread;
  }

  function visibleMessages(items: DmMessageRecord[], viewerId: string) {
    return items.filter((item) => !item.deletedFor.includes(viewerId));
  }

  async function previewOf(thread: DmThreadRecord, viewerId: string): Promise<string> {
    if (thread.hidden && thread.requestedBy !== viewerId) {
      return '';
    }
    const last = visibleMessages(await store.listMessages(thread.id), viewerId).sort((a, b) => b.createdAt - a.createdAt)[0];
    if (!last) return '';
    return decodePayload(decryptDmText(last.blob, key)).text;
  }

  async function unreadCount(thread: DmThreadRecord, viewerId: string): Promise<number> {
    const readAt = await store.getReadAt(thread.id, viewerId);
    return visibleMessages(await store.listMessages(thread.id), viewerId).filter(
      (item) => item.fromId !== viewerId && item.createdAt > readAt,
    ).length;
  }

  async function canSendInThread(user: UserRecord, thread: DmThreadRecord): Promise<void> {
    const peer = otherId(thread, user.id);
    if (await isBlocked(user.id, peer)) {
      throw new DmError(DM_BLOCKED, 403);
    }
    if (await store.isRestricted('system-admin', user.id)) {
      throw new DmError(DM_BLOCKED, 403);
    }
    if (thread.status === 'request' && thread.requestedBy !== user.id) {
      throw new DmError(DM_REQUEST_PENDING, 403);
    }
    if (thread.status === 'request' && thread.requestedBy === user.id) {
      const restrictedByPeer = await store.isRestricted(peer, user.id);
      const already = (await store.listMessages(thread.id)).some((item) => item.fromId === user.id);
      if (already && !restrictedByPeer) {
        throw new DmError(DM_REQUEST_PENDING, 403);
      }
    }
  }

  async function storeMessage(
    thread: DmThreadRecord,
    fromId: string,
    text: string,
    replyToId: string | null,
    extra?: Partial<StoredPayload>,
  ) {
    const scan = scanDmText(text);
    if (scan.blocked) {
      throw new DmError(DM_SUSPICIOUS, 422);
    }
    const payload = encodePayload({ text, kind: extra?.kind ?? 'text', ...extra });
    const blob = encryptDmText(payload, key);
    if (!blobLooksEncrypted(blob, payload) || !blobLooksEncrypted(blob, text)) {
      throw new DmError('Mesaj saklanamadı', 500);
    }
    const stored: DmMessageRecord = {
      id: randomUUID(),
      threadId: thread.id,
      fromId,
      blob,
      replyToId,
      createdAt: now(),
      deletedFor: [],
    };
    await store.saveMessage(stored);
    if (scan.suspicious) {
      if (thread.status === 'request') {
        thread.hidden = true;
        await store.saveThread(thread);
      }
      await store.saveReport({
        id: randomUUID(),
        threadId: thread.id,
        messageId: stored.id,
        mediaId: extra?.mediaId ?? null,
        reporter: 'system',
        reason: scan.reasons[0] ?? 'other',
        createdAt: now(),
      });
      deps.audit.append({
        actorPseudonym: pseudonymFor(fromId),
        action: 'dm_auto_review',
        detail: `thread=${thread.id}`,
      });
    }
    return stored;
  }

  async function viewMessage(item: DmMessageRecord, viewerId: string, thread: DmThreadRecord) {
    const peer = otherId(thread, viewerId);
    const peerSettings = await settingsOf(peer);
    const mineSettings = await settingsOf(viewerId);
    const readAt = await store.getReadAt(thread.id, peer);
    const showRead =
      item.fromId === viewerId &&
      mineSettings.readReceipts &&
      peerSettings.readReceipts &&
      thread.status === 'open' &&
      readAt >= item.createdAt;
    let replyPreview: string | null = null;
    if (item.replyToId) {
      const replied = await store.getMessage(item.replyToId);
      if (replied && replied.threadId === thread.id && !replied.deletedFor.includes(viewerId)) {
        replyPreview = decodePayload(decryptDmText(replied.blob, key)).text;
      }
    }
    const payload = decodePayload(decryptDmText(item.blob, key));
    const media = payload.mediaId ? await store.getMedia(payload.mediaId) : undefined;
    return {
      schema_version: DM_SCHEMA_VERSION,
      id: item.id,
      threadId: item.threadId,
      fromId: item.fromId,
      mine: item.fromId === viewerId,
      text: payload.text,
      kind: payload.kind,
      mediaId: payload.mediaId ?? null,
      mediaMime: media?.mime ?? null,
      mediaName: media?.filename ?? null,
      scanStatus: media?.status === 'released' ? 'ready' : payload.scanStatus ?? null,
      card: payload.card ?? null,
      replyToId: item.replyToId,
      replyPreview,
      createdAt: item.createdAt,
      read: showRead,
    };
  }

  function visibleForViewer(items: DmMessageRecord[], viewerId: string, payloads: Map<string, StoredPayload>) {
    return items.filter((item) => {
      if (item.deletedFor.includes(viewerId)) return false;
      const payload = payloads.get(item.id);
      if (payload?.kind === 'media' && payload.scanStatus !== 'ready' && item.fromId !== viewerId) {
        return false;
      }
      return true;
    });
  }

  return {
    async access(accessToken: string | undefined) {
      const user = requireUser(accessToken);
      return {
        schema_version: DM_SCHEMA_VERSION,
        allowed: user.adultConfirmed === true,
        adultConfirmed: user.adultConfirmed === true,
        mediaEnabled,
      };
    },

    async inbox(accessToken: string | undefined, query: { q?: string; cursor?: string }) {
      const user = requireUser(accessToken);
      requireAdult(user);
      await expireOld();
      const needle = query.q?.trim().toLocaleLowerCase('tr') ?? '';
      const threads = await store.listThreads();
      const items = [];
      for (const thread of threads) {
        if (thread.userLow !== user.id && thread.userHigh !== user.id) continue;
        if (!(thread.status === 'open' || thread.requestedBy === user.id)) continue;
        const peerId = otherId(thread, user.id);
        if (await store.isRestricted(user.id, peerId)) continue;
        if (await store.isBlocked(user.id, peerId)) continue;
        const peer = publicPeer(peerId);
        const visible = visibleMessages(await store.listMessages(thread.id), user.id);
        items.push({
          schema_version: DM_SCHEMA_VERSION,
          id: thread.id,
          peer,
          preview: await previewOf(thread, user.id),
          unread: await unreadCount(thread, user.id),
          muted: await store.isMuted(user.id, thread.id),
          pending: thread.status === 'request',
          updatedAt: Math.max(thread.createdAt, ...visible.map((item) => item.createdAt)),
        });
      }
      const filtered = items
        .filter((item) => {
          if (!needle) return true;
          return (
            item.peer.displayName.toLocaleLowerCase('tr').includes(needle) ||
            item.peer.username.toLocaleLowerCase('tr').includes(needle)
          );
        })
        .sort((a, b) => b.updatedAt - a.updatedAt);
      const start = query.cursor ? filtered.findIndex((item) => item.id === query.cursor) + 1 : 0;
      const page = filtered.slice(Math.max(0, start), Math.max(0, start) + DM_PAGE_SIZE);
      let requestCount = 0;
      for (const thread of threads) {
        if (thread.userLow !== user.id && thread.userHigh !== user.id) continue;
        if (thread.status !== 'request' || thread.requestedBy === user.id) continue;
        if (await store.isBlocked(user.id, thread.requestedBy)) continue;
        requestCount += 1;
      }
      return {
        schema_version: DM_SCHEMA_VERSION,
        threads: page,
        nextCursor: page.length === DM_PAGE_SIZE ? page[page.length - 1]?.id ?? null : null,
        requestCount,
        mediaEnabled,
      };
    },

    async requests(accessToken: string | undefined) {
      const user = requireUser(accessToken);
      requireAdult(user);
      const threads = await store.listThreads();
      const items = [];
      for (const thread of threads) {
        if (thread.userLow !== user.id && thread.userHigh !== user.id) continue;
        if (thread.status !== 'request' || thread.requestedBy === user.id) continue;
        if (await store.isBlocked(user.id, thread.requestedBy)) continue;
        const first = (await store.listMessages(thread.id))[0];
        items.push({
          schema_version: DM_SCHEMA_VERSION,
          id: thread.id,
          hidden: thread.hidden,
          peer: publicPeer(thread.requestedBy),
          preview: thread.hidden ? '' : first ? decodePayload(decryptDmText(first.blob, key)).text : '',
          createdAt: thread.createdAt,
        });
      }
      const restrictedPeers = (await store.listRestricted(user.id)).map((id) => publicPeer(id));
      return { schema_version: DM_SCHEMA_VERSION, requests: items, restricted: restrictedPeers };
    },

    async open(accessToken: string | undefined, body: unknown) {
      const user = requireUser(accessToken);
      requireAdult(user);
      if (!mediaEnabled && body && typeof body === 'object' && 'media' in body) {
        throw new DmError(DM_MEDIA_DISABLED, 403);
      }
      const parsed = dmOpenSchema.parse(body);
      const username = normalizeUsername(parsed.username);
      const peer = username ? deps.identity.store.getUserByUsername(username) : undefined;
      if (!peer || peer.status !== 'active') {
        throw new DmError('Kullanıcı bulunamadı', 404);
      }
      if (peer.id === user.id) {
        throw new DmError('Kendinize mesaj gönderemezsiniz', 400);
      }
      requireAdult(peer);
      if (await isBlocked(user.id, peer.id)) {
        throw new DmError(DM_BLOCKED, 403);
      }
      hit(sendHits, user.id, DM_MESSAGE_RATE_LIMIT, DM_MESSAGE_RATE_WINDOW_MS, DM_RATE_LIMIT);
      let thread = await store.getThreadByPair(user.id, peer.id);
      const mutual = deps.feed.areMutualFollowers(user.id, peer.id);
      const restrictedByPeer = await store.isRestricted(peer.id, user.id);
      if (!thread) {
        if (!mutual) {
          hit(requestHits, user.id, DM_REQUEST_RATE_LIMIT, DM_REQUEST_RATE_WINDOW_MS, DM_REQUEST_LIMIT);
          if (now() - user.createdAt < DM_NEW_ACCOUNT_MS) {
            hit(
              requestHits,
              `new:${user.id}`,
              DM_NEW_ACCOUNT_REQUEST_LIMIT,
              DM_NEW_ACCOUNT_REQUEST_WINDOW_MS,
              DM_NEW_ACCOUNT_LIMIT,
            );
          }
        }
        thread = {
          id: randomUUID(),
          userLow: user.id < peer.id ? user.id : peer.id,
          userHigh: user.id < peer.id ? peer.id : user.id,
          status: mutual && !restrictedByPeer ? 'open' : 'request',
          requestedBy: user.id,
          hidden: false,
          createdAt: now(),
        };
        await store.saveThread(thread);
      } else {
        await canSendInThread(user, thread);
      }
      const stored = await storeMessage(thread, user.id, parsed.text, null);
      return {
        schema_version: DM_SCHEMA_VERSION,
        threadId: thread.id,
        status: thread.status,
        message: await viewMessage(stored, user.id, thread),
      };
    },

    async thread(accessToken: string | undefined, threadId: string) {
      const user = requireUser(accessToken);
      requireAdult(user);
      await expireOld();
      const thread = await threadFor(user.id, threadId);
      const peerId = otherId(thread, user.id);
      if (await store.isBlocked(user.id, peerId)) {
        throw new DmError('Sohbet bulunamadı', 404);
      }
      if (thread.status === 'request' && thread.requestedBy !== user.id && thread.hidden) {
        return {
          schema_version: DM_SCHEMA_VERSION,
          id: thread.id,
          status: thread.status,
          hidden: true,
          peer: publicPeer(peerId),
          messages: [],
          typing: false,
          muted: await store.isMuted(user.id, thread.id),
          mediaEnabled,
        };
      }
      const peerTypingAt = typing.get(`${thread.id}:${peerId}`) ?? 0;
      const showTyping =
        (await settingsOf(user.id)).typingIndicator &&
        (await settingsOf(peerId)).typingIndicator &&
        thread.status === 'open' &&
        now() - peerTypingAt < DM_TYPING_TTL_MS;
      const raw = (await store.listMessages(thread.id)).sort((a, b) => a.createdAt - b.createdAt);
      const payloads = new Map<string, StoredPayload>();
      for (const item of raw) {
        payloads.set(item.id, decodePayload(decryptDmText(item.blob, key)));
      }
      const messages = visibleForViewer(raw, user.id, payloads);
      const viewed = [];
      for (const item of messages) {
        viewed.push(await viewMessage(item, user.id, thread));
      }
      return {
        schema_version: DM_SCHEMA_VERSION,
        id: thread.id,
        status: thread.status,
        hidden: thread.hidden,
        peer: publicPeer(peerId),
        messages: viewed,
        typing: showTyping,
        muted: await store.isMuted(user.id, thread.id),
        mediaEnabled,
      };
    },

    async send(accessToken: string | undefined, threadId: string, body: unknown) {
      const user = requireUser(accessToken);
      requireAdult(user);
      if (!mediaEnabled && body && typeof body === 'object' && ('media' in body || 'photo' in body || 'pdf' in body)) {
        throw new DmError(DM_MEDIA_DISABLED, 403);
      }
      const parsed = dmSendSchema.parse(body);
      const thread = await threadFor(user.id, threadId);
      const peerId = otherId(thread, user.id);
      const restrictedFollowUp =
        thread.status === 'request' && thread.requestedBy === user.id && (await store.isRestricted(peerId, user.id));
      if (thread.status !== 'open' && !restrictedFollowUp) {
        throw new DmError(DM_REQUEST_PENDING, 403);
      }
      await canSendInThread(user, thread);
      hit(sendHits, user.id, DM_MESSAGE_RATE_LIMIT, DM_MESSAGE_RATE_WINDOW_MS, DM_RATE_LIMIT);
      if (parsed.replyToId) {
        const replied = await store.getMessage(parsed.replyToId);
        if (!replied || replied.threadId !== thread.id) {
          throw new DmError('Yanıtlanan mesaj bulunamadı', 404);
        }
      }
      const stored = await storeMessage(thread, user.id, parsed.text, parsed.replyToId ?? null);
      return { schema_version: DM_SCHEMA_VERSION, message: await viewMessage(stored, user.id, thread) };
    },

    async accept(accessToken: string | undefined, threadId: string) {
      const user = requireUser(accessToken);
      requireAdult(user);
      const thread = await threadFor(user.id, threadId);
      if (thread.status !== 'request' || thread.requestedBy === user.id) {
        throw new DmError('Bu istek kabul edilemez', 400);
      }
      if (await isBlocked(user.id, thread.requestedBy)) {
        throw new DmError(DM_BLOCKED, 403);
      }
      thread.status = 'open';
      thread.hidden = false;
      await store.saveThread(thread);
      return { schema_version: DM_SCHEMA_VERSION, accepted: true, threadId: thread.id };
    },

    async removeRequest(accessToken: string | undefined, threadId: string) {
      const user = requireUser(accessToken);
      requireAdult(user);
      const thread = await threadFor(user.id, threadId);
      if (thread.status !== 'request') {
        throw new DmError('İstek bulunamadı', 404);
      }
      await store.deleteThread(thread.id);
      return { schema_version: DM_SCHEMA_VERSION, deleted: true };
    },

    async markRead(accessToken: string | undefined, threadId: string) {
      const user = requireUser(accessToken);
      requireAdult(user);
      const thread = await threadFor(user.id, threadId);
      if (thread.status !== 'open') {
        return { schema_version: DM_SCHEMA_VERSION, read: false };
      }
      await store.setReadAt(thread.id, user.id, now());
      return { schema_version: DM_SCHEMA_VERSION, read: true };
    },

    async setTyping(accessToken: string | undefined, threadId: string) {
      const user = requireUser(accessToken);
      requireAdult(user);
      const thread = await threadFor(user.id, threadId);
      if (!(await settingsOf(user.id)).typingIndicator || thread.status !== 'open') {
        return { schema_version: DM_SCHEMA_VERSION, typing: false };
      }
      typing.set(`${thread.id}:${user.id}`, now());
      return { schema_version: DM_SCHEMA_VERSION, typing: true };
    },

    async deleteMessage(accessToken: string | undefined, messageId: string) {
      const user = requireUser(accessToken);
      requireAdult(user);
      const item = await store.getMessage(messageId);
      if (!item) {
        throw new DmError('Mesaj bulunamadı', 404);
      }
      await threadFor(user.id, item.threadId);
      await store.hideMessage(item.id, user.id);
      return { schema_version: DM_SCHEMA_VERSION, deleted: true };
    },

    async muteThread(accessToken: string | undefined, threadId: string, mutedOn: boolean) {
      const user = requireUser(accessToken);
      requireAdult(user);
      await threadFor(user.id, threadId);
      await store.setMuted(user.id, threadId, mutedOn);
      return { schema_version: DM_SCHEMA_VERSION, muted: mutedOn };
    },

    async blockUser(accessToken: string | undefined, body: unknown) {
      const user = requireUser(accessToken);
      requireAdult(user);
      const parsed = dmUserActionSchema.parse(body);
      if (parsed.userId === user.id) {
        throw new DmError('Kendinizi engelleyemezsiniz', 400);
      }
      await store.setBlocked(user.id, parsed.userId);
      deps.feed.block(accessToken, { schema_version: 1, userId: parsed.userId });
      return { schema_version: DM_SCHEMA_VERSION, blocked: true };
    },

    async listBlocked(accessToken: string | undefined) {
      const user = requireUser(accessToken);
      requireAdult(user);
      const blocked = (await store.listBlocked(user.id)).map((id) => publicPeer(id));
      return { schema_version: DM_SCHEMA_VERSION, blocked };
    },

    async unblockUser(accessToken: string | undefined, body: unknown) {
      const user = requireUser(accessToken);
      requireAdult(user);
      const parsed = dmUserActionSchema.parse(body);
      if (parsed.userId === user.id) {
        throw new DmError('Kendinizin engelini kaldıramazsınız', 400);
      }
      await store.clearBlocked(user.id, parsed.userId);
      deps.feed.unblock(accessToken, { schema_version: 1, userId: parsed.userId });
      const thread = await store.getThreadByPair(user.id, parsed.userId);
      return {
        schema_version: DM_SCHEMA_VERSION,
        blocked: false,
        threadId: thread?.id ?? null,
      };
    },

    async restrictUser(accessToken: string | undefined, body: unknown) {
      const user = requireUser(accessToken);
      requireAdult(user);
      const parsed = dmUserActionSchema.parse(body);
      if (parsed.userId === user.id) {
        throw new DmError('Kendinizi kısıtlayamazsınız', 400);
      }
      await store.setRestricted(user.id, parsed.userId);
      const thread = await store.getThreadByPair(user.id, parsed.userId);
      if (thread) {
        thread.status = 'request';
        thread.requestedBy = parsed.userId;
        await store.saveThread(thread);
      }
      return { schema_version: DM_SCHEMA_VERSION, restricted: true };
    },

    async report(accessToken: string | undefined, body: unknown) {
      const user = requireUser(accessToken);
      requireAdult(user);
      const parsed = dmReportSchema.parse(body);
      await threadFor(user.id, parsed.threadId);
      let messageId = parsed.messageId ?? null;
      if (!messageId) {
        const latest = (await store.listMessages(parsed.threadId)).sort((a, b) => b.createdAt - a.createdAt)[0];
        messageId = latest?.id ?? null;
      }
      if (await store.hasReport(user.id, parsed.threadId, messageId)) {
        throw new DmError('Bu içeriği zaten şikâyet ettiniz', 409);
      }
      let mediaId: string | null = null;
      if (messageId) {
        const reported = await store.getMessage(messageId);
        if (reported && reported.threadId === parsed.threadId) {
          mediaId = decodePayload(decryptDmText(reported.blob, key)).mediaId ?? null;
        }
      }
      await store.saveReport({
        id: randomUUID(),
        threadId: parsed.threadId,
        messageId,
        mediaId,
        reporter: user.id,
        reason: parsed.reason,
        createdAt: now(),
      });
      deps.audit.append({
        actorPseudonym: pseudonymFor(user.id),
        action: 'dm_report',
        detail: parsed.reason,
      });
      return { schema_version: DM_SCHEMA_VERSION, accepted: true, queued: true };
    },

    async getSettings(accessToken: string | undefined) {
      const user = requireUser(accessToken);
      requireAdult(user);
      return { schema_version: DM_SCHEMA_VERSION, ...(await settingsOf(user.id)) };
    },

    async putSettings(accessToken: string | undefined, body: unknown) {
      const user = requireUser(accessToken);
      requireAdult(user);
      const parsed = dmSettingsSchema.parse(body);
      await store.saveSettings(user.id, {
        readReceipts: parsed.readReceipts,
        typingIndicator: parsed.typingIndicator,
        notifications: parsed.notifications,
        hideNotificationContent: parsed.hideNotificationContent,
      });
      return { schema_version: DM_SCHEMA_VERSION, ...(await settingsOf(user.id)) };
    },

    async uploadMedia(accessToken: string | undefined, body: unknown) {
      const user = requireUser(accessToken);
      requireAdult(user);
      if (!mediaEnabled) {
        throw new DmError(DM_MEDIA_DISABLED, 403);
      }
      const parsed = dmMediaUploadSchema.parse(body);
      const thread = await threadFor(user.id, parsed.threadId);
      if (thread.status !== 'open') {
        throw new DmError(DM_MEDIA_REQUEST, 403);
      }
      await canSendInThread(user, thread);
      const peer = deps.identity.store.getUserById(otherId(thread, user.id));
      if (!peer || peer.adultConfirmed !== true) {
        throw new DmError(DM_ADULT_REQUIRED, 403);
      }
      const dayStart = new Date(now());
      dayStart.setUTCHours(0, 0, 0, 0);
      if ((await store.countMediaSince(user.id, dayStart.getTime())) >= DM_MEDIA_DAILY_LIMIT) {
        throw new DmError(DM_MEDIA_DAILY, 429);
      }
      let bytes = decodeBase64(parsed.contentBase64);
      if (bytes.byteLength === 0 || bytes.byteLength > DM_MEDIA_MAX_BYTES) {
        throw new DmError(DM_MEDIA_SIZE, 400);
      }
      const magic = detectMimeFromMagic(bytes);
      if (!magic || magic !== parsed.mime || !dmMediaMimes.includes(magic)) {
        throw new DmError(DM_MEDIA_TYPE, 422);
      }
      if (magic === 'image/jpeg' && jpegHasExif(bytes)) {
        bytes = stripJpegExif(bytes);
      }
      const malware = scanDmMalware({ filename: parsed.filename, mime: magic, bytes });
      if (malware.blocked || malware.uncertain) {
        throw new DmError(DM_MEDIA_SCAN, 422);
      }
      const mediaId = randomUUID();
      const media: DmMediaRecord = {
        id: mediaId,
        ownerId: user.id,
        threadId: thread.id,
        filename: parsed.filename,
        mime: magic,
        status: 'quarantine',
        blob: encryptDmBytes(bytes, key),
        createdAt: now(),
      };
      await store.saveMedia(media);
      try {
        uploads.accept({
          ownerId: user.id,
          filename: parsed.filename,
          declaredMime: magic,
          bytes,
        });
      } catch {
        throw new DmError(DM_MEDIA_TYPE, 422);
      }
      let ocrText = '';
      let ocrFailed = false;
      let faceCount: number | 'failed' | 'uncertain' = 0;
      if (magic.startsWith('image/')) {
        try {
          const read = deps.cost
            ? await deps.cost.runPaidCall({
                userId: user.id,
                actorPseudonym: pseudonymFor(user.id),
                kind: 'ocr',
                amountUsd: 0,
                allowWhenPaidDisabled: true,
                execute: () => ocr.read(bytes, magic),
              })
            : await ocr.read(bytes, magic);
          ocrText = read.text;
          if (read.quality !== 'ok') ocrFailed = true;
        } catch {
          ocrFailed = true;
        }
        try {
          faceCount = await faces.detect(bytes, magic);
        } catch {
          faceCount = 'failed';
        }
      }
      const pii = magic.startsWith('image/')
        ? scanMarketPhotoPii({ ocrText, ocrFailed, faces: faceCount })
        : { blocked: false, categories: [] as string[] };
      const inappropriate = scanDmInappropriate({
        filename: parsed.filename,
        ocrText,
        ocrFailed: magic.startsWith('image/') ? ocrFailed : false,
        faces: magic.startsWith('image/') ? faceCount : 0,
      });
      if (pii.blocked || inappropriate.blocked) {
        media.status = inappropriate.review || pii.blocked ? 'review' : 'rejected';
        await store.saveMedia(media);
        await store.saveReport({
          id: randomUUID(),
          threadId: thread.id,
          messageId: null,
          mediaId,
          reporter: 'system',
          reason: 'inappropriate_media',
          createdAt: now(),
        });
        deps.audit.append({
          actorPseudonym: pseudonymFor(user.id),
          action: 'dm_media_review',
          detail: `media=${mediaId}`,
        });
        throw new DmError(DM_MEDIA_SCAN, 422);
      }
      media.status = 'released';
      await store.saveMedia(media);
      const stored = await storeMessage(thread, user.id, parsed.filename, null, {
        kind: 'media',
        mediaId,
        scanStatus: 'ready',
      });
      return {
        schema_version: DM_SCHEMA_VERSION,
        mediaId,
        status: 'released',
        message: await viewMessage(stored, user.id, thread),
      };
    },

    async sendCard(accessToken: string | undefined, threadId: string, body: unknown) {
      const user = requireUser(accessToken);
      requireAdult(user);
      const parsed = dmSendCardSchema.parse(body);
      const thread = await threadFor(user.id, threadId);
      if (thread.status !== 'open') {
        throw new DmError(DM_REQUEST_PENDING, 403);
      }
      await canSendInThread(user, thread);
      if (!cardLicenseOk(parsed.card)) {
        throw new DmError(DM_CARD_LICENSE, 422);
      }
      hit(sendHits, user.id, DM_MESSAGE_RATE_LIMIT, DM_MESSAGE_RATE_WINDOW_MS, DM_RATE_LIMIT);
      const stored = await storeMessage(thread, user.id, parsed.card.title, parsed.replyToId ?? null, {
        kind: 'card',
        card: parsed.card,
      });
      return { schema_version: DM_SCHEMA_VERSION, message: await viewMessage(stored, user.id, thread) };
    },

    async getMedia(accessToken: string | undefined, mediaId: string) {
      const user = requireUser(accessToken);
      requireAdult(user);
      const media = await store.getMedia(mediaId);
      if (!media || media.status !== 'released') {
        throw new DmError('Medya bulunamadı', 404);
      }
      await threadFor(user.id, media.threadId);
      return {
        schema_version: DM_SCHEMA_VERSION,
        id: media.id,
        filename: media.filename,
        mime: media.mime,
        contentBase64: Buffer.from(decryptDmBytes(media.blob, key)).toString('base64'),
      };
    },

    async storedCiphertexts() {
      return store.listCiphertexts();
    },

    async listReports() {
      const reports = await store.listReports();
      return reports.map((item) => ({
        ...item,
        reporter: item.reporter === 'system' ? 'system' : pseudonymFor(item.reporter),
      }));
    },

    async adminListReports(accessToken: string | undefined) {
      requireAdmin(accessToken);
      const reports = await store.listReports();
      return {
        schema_version: DM_SCHEMA_VERSION,
        reports: reports.map((item) => ({
          id: item.id,
          threadId: item.threadId,
          messageId: item.messageId,
          mediaId: item.mediaId,
          reporter: item.reporter === 'system' ? 'system' : pseudonymFor(item.reporter),
          reason: item.reason,
          createdAt: item.createdAt,
        })),
      };
    },

    async adminGetReport(accessToken: string | undefined, reportId: string) {
      const admin = requireAdmin(accessToken);
      const report = await store.getReport(reportId);
      if (!report) {
        throw new DmError('Şikâyet bulunamadı', 404);
      }
      deps.audit.append({
        actorPseudonym: pseudonymFor(admin.id),
        action: 'dm_admin_report_view',
        detail: `report=${report.id}`,
      });
      const thread = await store.getThread(report.threadId);
      let message = null;
      let messageId = report.messageId;
      if (!messageId && thread) {
        const latest = (await store.listMessages(thread.id)).sort((a, b) => b.createdAt - a.createdAt)[0];
        messageId = latest?.id ?? null;
      }
      if (messageId) {
        const item = await store.getMessage(messageId);
        if (item && thread) {
          message = await viewMessage(item, thread.userLow, thread);
        }
      }
      let media = null;
      const mediaId = message?.mediaId ?? report.mediaId;
      if (mediaId) {
        const file = await store.getMedia(mediaId);
        if (file) {
          media = { id: file.id, filename: file.filename, mime: file.mime, status: file.status, ownerId: file.ownerId };
        }
      }
      return {
        schema_version: DM_SCHEMA_VERSION,
        report: {
          id: report.id,
          threadId: report.threadId,
          messageId: report.messageId,
          mediaId: report.mediaId,
          reporter: report.reporter === 'system' ? 'system' : pseudonymFor(report.reporter),
          reason: report.reason,
          createdAt: report.createdAt,
        },
        message,
        media,
      };
    },

    async adminRestrict(accessToken: string | undefined, body: unknown) {
      const admin = requireAdmin(accessToken);
      const parsed = dmAdminRestrictSchema.parse(body);
      const reports = (await store.listReports()).filter((item) => {
        return item.reporter !== parsed.userId;
      });
      if (reports.length < 1) {
        throw new DmError('Kısıtlama için şikâyet gerekir', 400);
      }
      await store.setRestricted('system-admin', parsed.userId);
      deps.audit.append({
        actorPseudonym: pseudonymFor(admin.id),
        action: 'dm_admin_restrict',
        detail: `user=${pseudonymFor(parsed.userId)}`,
      });
      return { schema_version: DM_SCHEMA_VERSION, restricted: true };
    },

    async deleteByOwner(userId: string) {
      await store.deleteByOwner(userId);
    },

    async purgeExpired() {
      await expireOld();
    },
  };
}

export type DmService = ReturnType<typeof createDmService>;
