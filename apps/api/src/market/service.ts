import {
  MARKET_ADULT_REQUIRED,
  MARKET_BANNED_MESSAGE,
  MARKET_CONDITION_REQUIRED,
  MARKET_LOCATION_DENIED,
  MARKET_NEW_ONLY,
  MARKET_PAGE_SIZE,
  MARKET_PHOTO_BLOCKED,
  MARKET_PHOTO_DAILY,
  MARKET_PHOTO_DAILY_LIMIT,
  MARKET_PHOTO_LIMIT,
  MARKET_PHOTO_MAX,
  MARKET_PHOTO_SCAN_USD,
  MARKET_PHOTOS_DISABLED,
  MARKET_PRICE_REQUIRED,
  MARKET_REVIEW_MESSAGE,
  MARKET_SAFETY_REQUIRED,
  MARKET_SCHEMA_VERSION,
  MARKET_STORE_DENIED,
  detectMimeFromMagic,
  discountIsNewProduct,
  jpegHasExif,
  listingConditions,
  marketDiscountCatalog,
  marketDiscountOpenSchema,
  marketListingSchema,
  marketMessageSchema,
  marketPhotoMimes,
  marketPhotoUploadSchema,
  marketReportSchema,
  marketReviewSchema,
  parseMarketPrice,
  piiScanFailedClosed,
  safetyChecklistIds,
  scanBannedProduct,
  scanMarketPhotoPii,
  scanModeration,
  storeUrlAllowed,
  stripJpegExif,
  type ListingCondition,
  type MarketCategory,
  type MarketVisibility,
} from '@medsight/shared';
import { randomUUID } from 'node:crypto';
import type { IdentityService } from '../identity/service.ts';
import type { UserRecord } from '../identity/types.ts';
import type { AuditLog } from '../privacy/audit.ts';
import { PaidCallError, type CostService } from '../privacy/cost-service.ts';
import { createMockFaceAdapter, type FaceAdapter } from '../privacy/faces.ts';
import { createMockOcrAdapter, type OcrAdapter } from '../privacy/ocr.ts';
import { pseudonymFor } from '../privacy/publish-gate.ts';
import { createUploadStore, decodeBase64, type UploadStore } from '../privacy/uploads.ts';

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
  free: boolean;
  priceTry: number;
  photoIds: string[];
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
  uploads?: UploadStore;
  ocr?: OcrAdapter;
  faces?: FaceAdapter;
  cost?: CostService;
  photosEnabled?: boolean;
  now?: () => number;
}) {
  const now = deps.now ?? Date.now;
  const uploads = deps.uploads ?? createUploadStore(now);
  const ocr = deps.ocr ?? createMockOcrAdapter();
  const faces = deps.faces ?? createMockFaceAdapter();
  const photosEnabled = deps.photosEnabled === true;
  const listings = new Map<string, StoredListing>();
  const messages: StoredMessage[] = [];
  const reports = new Set<string>();
  const queue: QueueItem[] = [];
  const dailyPhotos = new Map<string, number>();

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
      free: listing.free,
      priceTry: listing.priceTry,
      photos: listing.photoIds.map((id) => ({ id })),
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

  function dayKey(): string {
    return new Date(now()).toISOString().slice(0, 10);
  }

  function dailyCount(userId: string): number {
    return dailyPhotos.get(`${userId}:${dayKey()}`) ?? 0;
  }

  async function scanPhotos(userId: string, photoIds: string[]): Promise<{ review: boolean; categories: string[] }> {
    if (!photosEnabled) {
      throw new MarketError(MARKET_PHOTOS_DISABLED, 403);
    }
    if (photoIds.length > MARKET_PHOTO_MAX) {
      throw new MarketError(MARKET_PHOTO_LIMIT, 400);
    }
    let review = false;
    const categories = new Set<string>();
    for (const photoId of photoIds) {
      const file = uploads.get(photoId);
      if (!file || file.ownerId !== userId) {
        throw new MarketError('Fotoğraf bulunamadı', 404);
      }
      if (file.status === 'rejected') {
        throw new MarketError(MARKET_PHOTO_BLOCKED, 422, ['upload_rejected']);
      }
      if (!file.mime.startsWith('image/') || !marketPhotoMimes.includes(file.mime as (typeof marketPhotoMimes)[number])) {
        throw new MarketError('Yalnızca JPEG, PNG veya WebP alınır.', 422, ['mime']);
      }
      if (file.mime === 'image/jpeg' && jpegHasExif(file.bytes)) {
        file.bytes = stripJpegExif(file.bytes);
      }
      let ocrText = '';
      let ocrFailed = false;
      let faceCount: number | 'failed' | 'uncertain' = 0;
      let uncertain = false;
      try {
        const read = deps.cost
          ? await deps.cost.runPaidCall({
              userId,
              actorPseudonym: pseudonymFor(userId),
              kind: 'ocr',
              amountUsd: MARKET_PHOTO_SCAN_USD,
              allowWhenPaidDisabled: true,
              execute: () => ocr.read(file.bytes, file.mime),
            })
          : await ocr.read(file.bytes, file.mime);
        ocrText = read.text;
        if (read.quality !== 'ok') {
          uncertain = true;
        }
      } catch (error) {
        if (error instanceof MarketError || error instanceof PaidCallError) {
          throw error;
        }
        ocrFailed = true;
      }
      try {
        faceCount = await faces.detect(file.bytes, file.mime);
      } catch {
        faceCount = 'failed';
      }
      const pii = scanMarketPhotoPii({
        ocrText,
        ocrFailed,
        faces: uncertain ? 'uncertain' : faceCount,
      });
      const hard = pii.categories.filter((item) => item !== 'uncertain' && item !== 'ocr_failed');
      if (hard.length > 0) {
        uploads.reject(photoId);
        append(userId, 'market.photo_blocked', hard.join(','));
        throw new MarketError(MARKET_PHOTO_BLOCKED, 422, hard);
      }
      const moderation = scanModeration(ocrText);
      const banned = scanBannedProduct(ocrText);
      if (moderation.blocked || banned.blocked || banned.review || uncertain || ocrFailed || pii.categories.includes('uncertain')) {
        review = true;
        for (const item of moderation.categories) categories.add(item);
        for (const item of banned.kinds) categories.add(item);
        if (uncertain || ocrFailed) categories.add('uncertain');
      }
    }
    return { review, categories: [...categories] };
  }

  return {
    photosEnabled() {
      return photosEnabled;
    },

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
        photosEnabled,
        photoScanUsd: MARKET_PHOTO_SCAN_USD,
        photoDailyLimit: MARKET_PHOTO_DAILY_LIMIT,
      };
    },

    getListing(accessToken: string | undefined, listingId: string) {
      const user = requireUser(accessToken);
      requireAdult(user);
      const listing = listings.get(listingId);
      if (!listing || listing.visibility === 'removed') {
        throw new MarketError('İlan bulunamadı', 404);
      }
      if (listing.visibility !== 'visible' && listing.authorId !== user.id) {
        throw new MarketError('İlan bulunamadı', 404);
      }
      return listingView(listing);
    },

    uploadPhoto(accessToken: string | undefined, body: unknown) {
      const user = requireUser(accessToken);
      requireAdult(user);
      if (!photosEnabled) {
        throw new MarketError(MARKET_PHOTOS_DISABLED, 403);
      }
      if (dailyCount(user.id) >= MARKET_PHOTO_DAILY_LIMIT) {
        throw new MarketError(MARKET_PHOTO_DAILY, 429);
      }
      const parsed = marketPhotoUploadSchema.parse(body);
      const bytes = decodeBase64(parsed.contentBase64);
      const magic = detectMimeFromMagic(bytes);
      if (!magic || magic !== parsed.mime || !marketPhotoMimes.includes(magic as (typeof marketPhotoMimes)[number])) {
        throw new MarketError('Dosya türü içerikle uyuşmuyor', 400, ['mime']);
      }
      const record = uploads.accept({
        ownerId: user.id,
        filename: parsed.filename,
        declaredMime: parsed.mime,
        bytes,
      });
      dailyPhotos.set(`${user.id}:${dayKey()}`, dailyCount(user.id) + 1);
      append(user.id, 'market.photo_quarantine', record.id);
      return {
        schema_version: MARKET_SCHEMA_VERSION,
        uploadId: record.id,
        status: record.status,
        mime: record.mime,
        estimatedScanUsd: MARKET_PHOTO_SCAN_USD,
        dailyRemaining: MARKET_PHOTO_DAILY_LIMIT - dailyCount(user.id),
      };
    },

    async createListing(accessToken: string | undefined, body: unknown) {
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
      const price = parseMarketPrice({
        free: raw.free === true,
        ...(typeof raw.priceTry === 'number'
          ? { priceTry: raw.priceTry }
          : raw.priceTry === undefined
            ? {}
            : { priceTry: Number(raw.priceTry) }),
      });
      if (raw.free !== true && raw.free !== false) {
        throw new MarketError(MARKET_PRICE_REQUIRED, 400);
      }
      if (!price.ok) {
        throw new MarketError(MARKET_PRICE_REQUIRED, 400);
      }
      const parsed = marketListingSchema.parse({ ...raw, free: price.free, priceTry: price.priceTry });
      const photoIds = parsed.photoIds ?? [];
      if (photoIds.length > 0 && !photosEnabled) {
        throw new MarketError(MARKET_PHOTOS_DISABLED, 403);
      }
      const defectNote = parsed.defectNote ?? '';
      const text = `${parsed.title}\n${parsed.text}\n${defectNote}`;
      scanText(text);
      const banned = scanBannedProduct(text);
      if (banned.blocked) {
        append(user.id, 'market.listing_rejected', banned.kinds.join(','));
        throw new MarketError(MARKET_BANNED_MESSAGE, 422, banned.kinds);
      }
      const photoScan = photoIds.length > 0 ? await scanPhotos(user.id, photoIds) : { review: false, categories: [] };
      const review = banned.review || photoScan.review;
      const listing: StoredListing = {
        id: randomUUID(),
        authorId: user.id,
        category: parsed.category,
        title: parsed.title,
        text: parsed.text,
        condition: parsed.condition,
        defectNote,
        free: price.free,
        priceTry: price.priceTry,
        photoIds,
        createdAt: now(),
        visibility: review ? 'hidden_review' : 'visible',
      };
      listings.set(listing.id, listing);
      if (!review) {
        for (const photoId of photoIds) {
          uploads.release(photoId);
        }
      }
      if (review) {
        queue.push({
          id: randomUUID(),
          listingId: listing.id,
          reason: photoScan.review ? 'photo_review' : 'suspicious_listing',
          createdAt: now(),
          open: true,
        });
        append(user.id, 'market.listing_review', photoScan.categories.join(',') || listing.id);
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
      if (parsed.decision === 'approve') {
        for (const photoId of listing.photoIds) {
          const file = uploads.get(photoId);
          if (file && file.status === 'quarantine') {
            uploads.release(photoId);
          }
        }
      } else {
        for (const photoId of listing.photoIds) {
          uploads.reject(photoId);
        }
      }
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
