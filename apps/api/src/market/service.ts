import {
  MARKET_ADULT_REQUIRED,
  MARKET_BANNED_MESSAGE,
  MARKET_CONDITION_REQUIRED,
  MARKET_LOCATION_DENIED,
  MARKET_NEW_ONLY,
  MARKET_PAGE_SIZE,
  MARKET_REVIEW_MESSAGE,
  MARKET_SAFETY_REQUIRED,
  MARKET_SCHEMA_VERSION,
  MARKET_STORE_DENIED,
  discountIsNewProduct,
  listingConditions,
  marketDiscountCatalog,
  marketDiscountOpenSchema,
  marketListingSchema,
  marketMessageSchema,
  marketReportSchema,
  marketReviewSchema,
  piiScanFailedClosed,
  safetyChecklistIds,
  scanBannedProduct,
  scanModeration,
  storeUrlAllowed,
  type ListingCondition,
  type MarketCategory,
  type MarketVisibility,
} from '@medsight/shared';
import { randomUUID } from 'node:crypto';
import type { IdentityService } from '../identity/service.ts';
import type { UserRecord } from '../identity/types.ts';
import type { AuditLog } from '../privacy/audit.ts';
import { pseudonymFor } from '../privacy/publish-gate.ts';

export class MarketError extends Error {
  readonly status: number;
  readonly reasons: string[];

  constructor(message: string, status = 400, reasons: string[] = []) {
    super(message);
    this.name = 'MarketError';
    this.status = status;
    this.reasons = reasons;
  }
}

type StoredListing = {
  id: string;
  authorId: string;
  category: MarketCategory;
  title: string;
  text: string;
  condition: ListingCondition;
  defectNote: string;
  createdAt: number;
  visibility: MarketVisibility;
};

type StoredMessage = {
  id: string;
  listingId: string;
  fromId: string;
  toId: string;
  text: string;
  createdAt: number;
};

type QueueItem = {
  id: string;
  listingId: string;
  reason: string;
  createdAt: number;
  open: boolean;
};

export function createMarketService(deps: {
  identity: IdentityService;
  audit: AuditLog;
  now?: () => number;
}) {
  const now = deps.now ?? Date.now;
  const listings = new Map<string, StoredListing>();
  const messages: StoredMessage[] = [];
  const reports = new Set<string>();
  const queue: QueueItem[] = [];

  function requireUser(accessToken: string | undefined): UserRecord {
    return deps.identity.requireUser(accessToken).user;
  }

  function requireAdult(user: UserRecord): void {
    if (user.adultConfirmed !== true) {
      throw new MarketError(MARKET_ADULT_REQUIRED, 403);
    }
  }

  function requireAdmin(accessToken: string | undefined): UserRecord {
    const user = requireUser(accessToken);
    if (user.role !== 'admin' || !user.totpEnabled) {
      throw new MarketError('Yetki yok', 403);
    }
    return user;
  }

  function authorOf(authorId: string) {
    const user = deps.identity.store.getUserById(authorId);
    return {
      id: authorId,
      username: user?.username ?? 'silinmis',
      displayName: user?.displayName ?? 'Silinmiş hesap',
    };
  }

  function listingView(listing: StoredListing) {
    return {
      schema_version: MARKET_SCHEMA_VERSION,
      id: listing.id,
      category: listing.category,
      title: listing.title,
      text: listing.text,
      condition: listing.condition,
      defectNote: listing.defectNote,
      visibility: listing.visibility,
      safetyChecklist: [...safetyChecklistIds],
      author: authorOf(listing.authorId),
      createdAt: listing.createdAt,
    };
  }

  function scanText(text: string): void {
    const pii = piiScanFailedClosed({ text });
    if (pii.blocked) {
      throw new MarketError('İlan kişisel veri nedeniyle yayınlanamaz.', 422, pii.categories);
    }
    const moderation = scanModeration(text);
    if (moderation.blocked) {
      throw new MarketError('İlan moderasyon kapısından geçemedi.', 422, moderation.categories);
    }
  }

  function append(userId: string, action: string, detail: string): void {
    deps.audit.append({
      actorPseudonym: pseudonymFor(userId),
      action,
      detail,
    });
  }

  return {
    listListings(accessToken: string | undefined, cursor?: string) {
      const user = requireUser(accessToken);
      requireAdult(user);
      const visible = [...listings.values()]
        .filter((item) => item.visibility === 'visible' || item.authorId === user.id)
        .filter((item) => item.visibility !== 'removed')
        .sort((left, right) => right.createdAt - left.createdAt);
      const start = cursor ? visible.findIndex((item) => item.id === cursor) + 1 : 0;
      const page = visible.slice(Math.max(0, start), Math.max(0, start) + MARKET_PAGE_SIZE);
      const next = visible[Math.max(0, start) + MARKET_PAGE_SIZE];
      return {
        schema_version: MARKET_SCHEMA_VERSION,
        listings: page.map((item) => listingView(item)),
        nextCursor: next?.id ?? null,
        safetyChecklist: [...safetyChecklistIds],
        conditions: [...listingConditions],
      };
    },

    createListing(accessToken: string | undefined, body: unknown) {
      const user = requireUser(accessToken);
      requireAdult(user);
      const raw = body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
      if (raw.location !== undefined) {
        throw new MarketError(MARKET_LOCATION_DENIED, 400);
      }
      if (typeof raw.condition === 'string' && !listingConditions.includes(raw.condition as ListingCondition)) {
        throw new MarketError(MARKET_CONDITION_REQUIRED, 400);
      }
      if (raw.safetyAcknowledged !== true) {
        throw new MarketError(MARKET_SAFETY_REQUIRED, 400);
      }
      const parsed = marketListingSchema.parse(body);
      const defectNote = parsed.defectNote ?? '';
      const text = `${parsed.title}\n${parsed.text}\n${defectNote}`;
      scanText(text);
      const banned = scanBannedProduct(text);
      if (banned.blocked) {
        append(user.id, 'market.listing_rejected', banned.kinds.join(','));
        throw new MarketError(MARKET_BANNED_MESSAGE, 422, banned.kinds);
      }
      const listing: StoredListing = {
        id: randomUUID(),
        authorId: user.id,
        category: parsed.category,
        title: parsed.title,
        text: parsed.text,
        condition: parsed.condition,
        defectNote,
        createdAt: now(),
        visibility: banned.review ? 'hidden_review' : 'visible',
      };
      listings.set(listing.id, listing);
      if (banned.review) {
        queue.push({
          id: randomUUID(),
          listingId: listing.id,
          reason: 'suspicious_listing',
          createdAt: now(),
          open: true,
        });
        append(user.id, 'market.listing_review', listing.id);
        return { ...listingView(listing), review: true, message: MARKET_REVIEW_MESSAGE };
      }
      append(user.id, 'market.listing_publish', listing.id);
      return listingView(listing);
    },

    sendMessage(accessToken: string | undefined, body: unknown) {
      const user = requireUser(accessToken);
      requireAdult(user);
      const parsed = marketMessageSchema.parse(body);
      const listing = listings.get(parsed.listingId);
      if (!listing || listing.visibility !== 'visible') {
        throw new MarketError('İlan bulunamadı', 404);
      }
      const party = listing.authorId === user.id || listing.authorId === parsed.toUserId;
      if (!party) {
        throw new MarketError('Bu ilanın alıcı veya satıcısı değilsiniz', 403);
      }
      scanText(parsed.text);
      const message: StoredMessage = {
        id: randomUUID(),
        listingId: listing.id,
        fromId: user.id,
        toId: parsed.toUserId,
        text: parsed.text,
        createdAt: now(),
      };
      messages.push(message);
      append(user.id, 'market.message', listing.id);
      return {
        schema_version: MARKET_SCHEMA_VERSION,
        id: message.id,
        delivered: true,
        safetyChecklist: [...safetyChecklistIds],
      };
    },

    listMessages(accessToken: string | undefined) {
      const user = requireUser(accessToken);
      requireAdult(user);
      return {
        schema_version: MARKET_SCHEMA_VERSION,
        messages: messages
          .filter((item) => item.fromId === user.id || item.toId === user.id)
          .map((item) => ({
            schema_version: MARKET_SCHEMA_VERSION,
            id: item.id,
            listingId: item.listingId,
            fromId: item.fromId,
            toId: item.toId,
            text: item.text,
            createdAt: item.createdAt,
          })),
        safetyChecklist: [...safetyChecklistIds],
      };
    },

    report(accessToken: string | undefined, body: unknown) {
      const user = requireUser(accessToken);
      requireAdult(user);
      const parsed = marketReportSchema.parse(body);
      const listing = listings.get(parsed.listingId);
      if (!listing) {
        throw new MarketError('İlan bulunamadı', 404);
      }
      const key = `${user.id}:${parsed.listingId}:${parsed.category}`;
      if (reports.has(key)) {
        throw new MarketError('Bu ilanı daha önce şikâyet ettiniz.', 409);
      }
      reports.add(key);
      listing.visibility = 'hidden_review';
      queue.push({
        id: randomUUID(),
        listingId: listing.id,
        reason: parsed.category,
        createdAt: now(),
        open: true,
      });
      append(user.id, 'market.report', `${parsed.category}:${listing.id}`);
      return { schema_version: MARKET_SCHEMA_VERSION, queued: true };
    },

    listDiscounts(accessToken: string | undefined) {
      const user = requireUser(accessToken);
      requireAdult(user);
      return {
        schema_version: MARKET_SCHEMA_VERSION,
        items: marketDiscountCatalog.filter((item) => discountIsNewProduct(item.condition) && storeUrlAllowed(item.url)),
      };
    },

    openDiscount(accessToken: string | undefined, body: unknown) {
      const user = requireUser(accessToken);
      requireAdult(user);
      const parsed = marketDiscountOpenSchema.parse(body);
      const item = marketDiscountCatalog.find((entry) => entry.id === parsed.discountId);
      if (!item || !discountIsNewProduct(item.condition)) {
        throw new MarketError(MARKET_NEW_ONLY, 400);
      }
      if (!storeUrlAllowed(parsed.url) || parsed.url !== item.url) {
        append(user.id, 'market.discount_denied', parsed.discountId);
        throw new MarketError(MARKET_STORE_DENIED, 422);
      }
      append(user.id, 'market.discount_open', item.id);
      return {
        schema_version: MARKET_SCHEMA_VERSION,
        url: item.url,
        warning: 'external_store',
        host: new URL(item.url).hostname,
      };
    },

    listQueue(accessToken: string | undefined) {
      requireAdmin(accessToken);
      return {
        schema_version: MARKET_SCHEMA_VERSION,
        items: queue.filter((item) => item.open),
      };
    },

    decide(accessToken: string | undefined, queueId: string, body: unknown) {
      const admin = requireAdmin(accessToken);
      const parsed = marketReviewSchema.parse(body);
      const item = queue.find((entry) => entry.id === queueId);
      if (!item || !item.open) {
        throw new MarketError('Kuyruk kaydı bulunamadı', 404);
      }
      const listing = listings.get(item.listingId);
      if (!listing) {
        throw new MarketError('İlan bulunamadı', 404);
      }
      listing.visibility = parsed.decision === 'approve' ? 'visible' : 'removed';
      item.open = false;
      append(admin.id, 'market.review', `${parsed.decision}:${listing.id}`);
      return { schema_version: MARKET_SCHEMA_VERSION, visibility: listing.visibility };
    },

    auditLog() {
      return deps.audit.list().filter((item) => item.action.startsWith('market.'));
    },

    deleteByOwner(userId: string) {
      for (const listing of listings.values()) {
        if (listing.authorId === userId) {
          listing.visibility = 'removed';
        }
      }
    },
  };
}

export type MarketService = ReturnType<typeof createMarketService>;
