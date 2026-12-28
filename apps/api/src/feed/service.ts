import {
  FEED_BLOCK_MESSAGE,
  FEED_BLOCKED_MESSAGE,
  FEED_CONDITION_REQUIRED_MESSAGE,
  FEED_CONSENT_MESSAGE,
  FEED_PAGE_SIZE,
  FEED_REPORT_DUP_MESSAGE,
  FEED_SAFETY_REQUIRED_MESSAGE,
  FEED_SCHEMA_VERSION,
  FEED_VIDEO_MESSAGE,
  REPORT_HIDE_THRESHOLD,
  STORY_TTL_MS,
  addLikeOnce,
  caseShareAllowed,
  checkLicenseAndSource,
  chipMatchesKind,
  feedAcademicSchema,
  feedBlockSchema,
  feedCommentSchema,
  feedCreatePostSchema,
  feedEditPostSchema,
  feedFollowSchema,
  feedListingSchema,
  feedMessageSchema,
  feedModerationDecisionSchema,
  feedReportSchema,
  feedStorySchema,
  isHiddenFromViewer,
  isVideoMime,
  piiScanFailedClosed,
  reportKey,
  safetyChecklistIds,
  scanBannedProduct,
  scanModeration,
  shouldHideForReports,
  storyExpired,
  type FeedAuthor,
  type FeedKind,
  type FeedPostView,
  type FeedStoryView,
  type FeedVisibility,
  type ListingCondition,
  type ReportTarget,
} from '@medsight/shared';
import { randomUUID } from 'node:crypto';
import type { IdentityService } from '../identity/service.ts';
import type { UserRecord } from '../identity/types.ts';
import type { AuditLog } from '../privacy/audit.ts';
import type { CostService } from '../privacy/cost-service.ts';
import type { FaceAdapter } from '../privacy/faces.ts';
import type { OcrAdapter } from '../privacy/ocr.ts';
import { pseudonymFor } from '../privacy/publish-gate.ts';
import type { UploadStore } from '../privacy/uploads.ts';

export class FeedError extends Error {
  readonly status: number;
  readonly reasons: string[];
  readonly piiCategories: string[];
  readonly moderationCategories: string[];

  constructor(
    message: string,
    status = 400,
    extra?: { reasons?: string[]; piiCategories?: string[]; moderationCategories?: string[] },
  ) {
    super(message);
    this.name = 'FeedError';
    this.status = status;
    this.reasons = extra?.reasons ?? [];
    this.piiCategories = extra?.piiCategories ?? [];
    this.moderationCategories = extra?.moderationCategories ?? [];
  }
}

type StoredMedia = {
  mime: string;
  bytes: Uint8Array;
};

type StoredPost = {
  id: string;
  authorId: string;
  kind: FeedKind;
  title: string;
  text: string;
  media?: StoredMedia;
  consent: boolean;
  license: string;
  sourceUrl: string;
  likes: Set<string>;
  saves: Set<string>;
  shareCount: number;
  createdAt: number;
  visibility: FeedVisibility;
  piiCleared: boolean;
};

type StoredComment = {
  id: string;
  postId: string;
  authorId: string;
  text: string;
  createdAt: number;
  visibility: FeedVisibility;
};

type StoredStory = {
  id: string;
  authorId: string;
  text: string;
  media?: StoredMedia;
  createdAt: number;
};

type StoredListing = {
  id: string;
  authorId: string;
  title: string;
  text: string;
  condition: ListingCondition;
  defectNote: string;
  createdAt: number;
  visibility: FeedVisibility;
};

type StoredMessage = {
  id: string;
  fromId: string;
  toId: string;
  text: string;
  createdAt: number;
};

type AffectedItem = { targetType: 'post' | 'comment' | 'listing'; id: string };

type QueueItem = {
  id: string;
  targetType: ReportTarget | 'story';
  targetId: string;
  reason: string;
  createdAt: number;
  open: boolean;
  affected: AffectedItem[];
};

type DemoAuthor = FeedAuthor;

const DEMO_AYSE: DemoAuthor = {
  id: 'demo-author-ayse',
  username: 'ornek_hemsire',
  displayName: 'Örnek Hemşire',
  branch: 'nursing',
  classYear: 2,
  academicApproved: true,
};

const DEMO_MERT: DemoAuthor = {
  id: 'demo-author-mert',
  username: 'ornek_ogrenci',
  displayName: 'Örnek Öğrenci',
  branch: 'medicine',
  classYear: 4,
  academicApproved: true,
};

export function createFeedService(deps: {
  identity: IdentityService;
  uploads: UploadStore;
  ocr: OcrAdapter;
  faces: FaceAdapter;
  cost: CostService;
  audit: AuditLog;
  now?: () => number;
  seedDemo?: boolean;
}) {
  const now = deps.now ?? Date.now;
  const posts = new Map<string, StoredPost>();
  const comments = new Map<string, StoredComment>();
  const stories = new Map<string, StoredStory>();
  const listings = new Map<string, StoredListing>();
  const messages: StoredMessage[] = [];
  const follows = new Map<string, Set<string>>();
  const blocks = new Map<string, Set<string>>();
  const mutes = new Map<string, Set<string>>();
  const reports = new Set<string>();
  const reportCounts = new Map<string, number>();
  const academic = new Set<string>();
  const restricted = new Set<string>();
  const warnings = new Map<string, number>();
  const queue: QueueItem[] = [];
  const demoAuthors = new Map<string, DemoAuthor>([
    [DEMO_AYSE.id, DEMO_AYSE],
    [DEMO_MERT.id, DEMO_MERT],
  ]);

  if (deps.seedDemo === true) {
    seedDemoPosts();
  }

  function seedDemoPosts() {
    const createdAt = now();
    posts.set('demo-post-anim01', {
      id: 'demo-post-anim01',
      authorId: DEMO_AYSE.id,
      kind: 'animation',
      title: 'Kardiyak fizyoloji animasyonu',
      text: 'Kalp döngüsü eğitim örneği.',
      consent: false,
      license: 'cc-by',
      sourceUrl: 'https://example.edu/kardiyak',
      likes: new Set(),
      saves: new Set(),
      shareCount: 0,
      createdAt,
      visibility: 'visible',
      piiCleared: true,
    });
    posts.set('demo-post-case01', {
      id: 'demo-post-case01',
      authorId: DEMO_MERT.id,
      kind: 'case',
      title: 'Hassas görsel',
      text: 'Hasta bilgisi içermediği doğrulandı.',
      consent: true,
      license: 'cc-by',
      sourceUrl: 'https://example.edu/vaka',
      likes: new Set(),
      saves: new Set(),
      shareCount: 0,
      createdAt: createdAt - 1,
      visibility: 'visible',
      piiCleared: true,
    });
  }

  function setFor(map: Map<string, Set<string>>, userId: string): Set<string> {
    const current = map.get(userId) ?? new Set<string>();
    map.set(userId, current);
    return current;
  }

  function optionalUser(accessToken: string | undefined): UserRecord | null {
    if (!accessToken) {
      return null;
    }
    return deps.identity.requireUser(accessToken).user;
  }

  function requireUser(accessToken: string | undefined): UserRecord {
    return deps.identity.requireUser(accessToken).user;
  }

  function requireAdmin(accessToken: string | undefined): UserRecord {
    const user = requireUser(accessToken);
    if (user.role !== 'admin' || !user.totpEnabled) {
      throw new FeedError('Yetki yok', 403);
    }
    return user;
  }

  function authorOf(authorId: string): FeedAuthor {
    const demo = demoAuthors.get(authorId);
    if (demo) {
      return demo;
    }
    const user = deps.identity.store.getUserById(authorId);
    if (!user || user.status === 'anonymized') {
      return {
        id: authorId,
        username: 'silinmis',
        displayName: 'Silinmiş hesap',
        branch: 'nursing',
        classYear: null,
        academicApproved: false,
      };
    }
    return {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      branch: user.branch,
      classYear: user.classYear,
      academicApproved: academic.has(user.id),
    };
  }

  function isAcademicApproved(userId: string): boolean {
    return academic.has(userId);
  }

  function hiddenSets(viewerId: string | null) {
    return {
      blockedIds: viewerId ? (blocks.get(viewerId) ?? new Set<string>()) : new Set<string>(),
      mutedIds: viewerId ? (mutes.get(viewerId) ?? new Set<string>()) : new Set<string>(),
    };
  }

  function blockedEitherWay(a: string, b: string): boolean {
    return Boolean(blocks.get(a)?.has(b) || blocks.get(b)?.has(a));
  }

  async function scanOrThrow(input: {
    userId: string;
    text: string;
    uploadId?: string;
  }): Promise<StoredMedia | undefined> {
    let ocrText = '';
    let ocrFailed = false;
    let faces: number | 'failed' | 'uncertain' = 0;
    let uncertainImage = false;
    let media: StoredMedia | undefined;

    if (input.uploadId) {
      const file = deps.uploads.get(input.uploadId);
      if (!file || file.ownerId !== input.userId) {
        throw new FeedError('Dosya bulunamadı', 404);
      }
      if (file.status === 'rejected') {
        throw new FeedError(FEED_BLOCKED_MESSAGE, 422, { reasons: ['upload_rejected'] });
      }
      if (isVideoMime(file.mime) || !file.mime.startsWith('image/')) {
        throw new FeedError(FEED_VIDEO_MESSAGE, 422, { reasons: ['video'] });
      }
      try {
        const ocr = await deps.cost.runPaidCall({
          userId: input.userId,
          actorPseudonym: pseudonymFor(input.userId),
          kind: 'ocr',
          amountUsd: 0,
          allowWhenPaidDisabled: true,
          execute: () => deps.ocr.read(file.bytes, file.mime),
        });
        ocrText = ocr.text;
        if (ocr.quality !== 'ok') {
          uncertainImage = true;
        }
      } catch {
        ocrFailed = true;
      }
      try {
        faces = await deps.faces.detect(file.bytes, file.mime);
      } catch {
        faces = 'failed';
      }
      media = { mime: file.mime, bytes: file.bytes };
    }

    const pii = piiScanFailedClosed({
      text: input.text,
      ocrText,
      ocrFailed,
      faces: uncertainImage ? 'uncertain' : faces,
    });
    const moderation = scanModeration(`${input.text}\n${ocrText}`);
    const reasons: string[] = [];
    if (pii.blocked) reasons.push('pii');
    if (moderation.blocked) reasons.push('moderation');

    deps.audit.append({
      actorPseudonym: pseudonymFor(input.userId),
      action: reasons.length === 0 ? 'feed_scan_allowed' : 'feed_scan_blocked',
      detail: reasons.length === 0 ? 'ok' : reasons.join(','),
    });

    if (input.uploadId) {
      if (reasons.length === 0) {
        deps.uploads.release(input.uploadId);
      } else {
        deps.uploads.reject(input.uploadId);
      }
    }

    if (reasons.length > 0) {
      throw new FeedError(FEED_BLOCKED_MESSAGE, 422, {
        reasons,
        piiCategories: pii.categories,
        moderationCategories: moderation.categories,
      });
    }
    return media;
  }

  function enqueue(
    targetType: QueueItem['targetType'],
    targetId: string,
    reason: string,
    affected: AffectedItem[],
  ) {
    queue.push({
      id: randomUUID(),
      targetType,
      targetId,
      reason,
      createdAt: now(),
      open: true,
      affected,
    });
    deps.audit.append({
      actorPseudonym: 'moderation',
      action: 'feed_queue',
      detail: `${targetType}:${reason}`,
    });
  }

  function hideTarget(targetType: string, targetId: string): AffectedItem[] {
    const affected: AffectedItem[] = [];
    if (targetType === 'post') {
      const post = posts.get(targetId);
      if (post && post.visibility === 'visible') {
        post.visibility = 'hidden_review';
        affected.push({ targetType: 'post', id: post.id });
      }
    }
    if (targetType === 'comment') {
      const comment = comments.get(targetId);
      if (comment && comment.visibility === 'visible') {
        comment.visibility = 'hidden_review';
        affected.push({ targetType: 'comment', id: comment.id });
      }
    }
    if (targetType === 'listing') {
      const listing = listings.get(targetId);
      if (listing && listing.visibility === 'visible') {
        listing.visibility = 'hidden_review';
        affected.push({ targetType: 'listing', id: listing.id });
      }
    }
    if (targetType === 'profile') {
      for (const post of posts.values()) {
        if (post.authorId === targetId && post.visibility === 'visible') {
          post.visibility = 'hidden_review';
          affected.push({ targetType: 'post', id: post.id });
        }
      }
      for (const comment of comments.values()) {
        if (comment.authorId === targetId && comment.visibility === 'visible') {
          comment.visibility = 'hidden_review';
          affected.push({ targetType: 'comment', id: comment.id });
        }
      }
      for (const listing of listings.values()) {
        if (listing.authorId === targetId && listing.visibility === 'visible') {
          listing.visibility = 'hidden_review';
          affected.push({ targetType: 'listing', id: listing.id });
        }
      }
    }
    return affected;
  }

  function setVisibility(item: AffectedItem, visibility: FeedVisibility) {
    if (item.targetType === 'post') {
      const post = posts.get(item.id);
      if (post && post.visibility === 'hidden_review') post.visibility = visibility;
      if (post && visibility === 'removed') post.visibility = 'removed';
    }
    if (item.targetType === 'comment') {
      const comment = comments.get(item.id);
      if (comment && comment.visibility === 'hidden_review') comment.visibility = visibility;
      if (comment && visibility === 'removed') comment.visibility = 'removed';
    }
    if (item.targetType === 'listing') {
      const listing = listings.get(item.id);
      if (listing && listing.visibility === 'hidden_review') listing.visibility = visibility;
      if (listing && visibility === 'removed') listing.visibility = 'removed';
    }
  }

  function listingView(listing: StoredListing) {
    return {
      schema_version: FEED_SCHEMA_VERSION,
      id: listing.id,
      title: listing.title,
      text: listing.text,
      condition: listing.condition,
      defectNote: listing.defectNote,
      safetyChecklist: [...safetyChecklistIds],
      author: authorOf(listing.authorId),
    };
  }

  function authorForQueue(item: QueueItem): string | undefined {
    if (item.targetType === 'profile') {
      return item.targetId;
    }
    return (
      posts.get(item.targetId)?.authorId ??
      comments.get(item.targetId)?.authorId ??
      listings.get(item.targetId)?.authorId
    );
  }

  function postView(post: StoredPost, viewer: UserRecord | null): FeedPostView {
    const author = authorOf(post.authorId);
    return {
      schema_version: FEED_SCHEMA_VERSION,
      id: post.id,
      kind: post.kind,
      title: post.title,
      text: post.text,
      author,
      likeCount: post.likes.size,
      commentCount: [...comments.values()].filter(
        (item) => item.postId === post.id && item.visibility === 'visible',
      ).length,
      saveCount: post.saves.size,
      shareCount: post.shareCount,
      liked: viewer ? post.likes.has(viewer.id) : false,
      saved: viewer ? post.saves.has(viewer.id) : false,
      following: viewer ? Boolean(follows.get(viewer.id)?.has(post.authorId)) : false,
      hasMedia: Boolean(post.media),
      sensitive: post.kind === 'case',
      piiCleared: post.piiCleared,
      createdAt: post.createdAt,
      visibility: post.visibility,
    };
  }

  function storyView(story: StoredStory): FeedStoryView {
    return {
      schema_version: FEED_SCHEMA_VERSION,
      id: story.id,
      text: story.text,
      author: authorOf(story.authorId),
      hasMedia: Boolean(story.media),
      createdAt: story.createdAt,
      expiresAt: story.createdAt + STORY_TTL_MS,
    };
  }

  function visiblePosts(viewer: UserRecord | null, chip: string): StoredPost[] {
    const { blockedIds, mutedIds } = hiddenSets(viewer?.id ?? null);
    return [...posts.values()]
      .filter((post) => {
        if (
          isHiddenFromViewer({
            authorId: post.authorId,
            viewerId: viewer?.id ?? null,
            blockedIds,
            mutedIds,
            visibility: post.visibility,
          })
        ) {
          return false;
        }
        if (blockedEitherWay(viewer?.id ?? '', post.authorId) && viewer) {
          return false;
        }
        if (!chipMatchesKind(chip, post.kind)) {
          return false;
        }
        if (chip === 'following') {
          if (!viewer) return false;
          return Boolean(follows.get(viewer.id)?.has(post.authorId));
        }
        return true;
      })
      .sort((a, b) => b.createdAt - a.createdAt || b.id.localeCompare(a.id));
  }

  return {
    listFeed(accessToken: string | undefined, query: { chip?: string; cursor?: string; limit?: number }) {
      const viewer = requireUser(accessToken);
      const chip = query.chip ?? 'all';
      const limit = Math.min(Math.max(query.limit ?? FEED_PAGE_SIZE, 1), FEED_PAGE_SIZE);
      const all = visiblePosts(viewer, chip);
      const start = query.cursor ? all.findIndex((item) => item.id === query.cursor) + 1 : 0;
      const slice = all.slice(Math.max(start, 0), Math.max(start, 0) + limit);
      const last = slice[slice.length - 1];
      const nextCursor = last && all[Math.max(start, 0) + limit] ? last.id : null;
      return {
        schema_version: FEED_SCHEMA_VERSION,
        items: slice.map((item) => postView(item, viewer)),
        nextCursor,
      };
    },

    listStories(accessToken: string | undefined) {
      const viewer = requireUser(accessToken);
      const { blockedIds, mutedIds } = hiddenSets(viewer?.id ?? null);
      const at = now();
      const items = [...stories.values()]
        .filter((story) => {
          if (storyExpired(story.createdAt, at)) return false;
          if (viewer && (blockedIds.has(story.authorId) || mutedIds.has(story.authorId))) return false;
          if (viewer && blockedEitherWay(viewer.id, story.authorId)) return false;
          return true;
        })
        .sort((a, b) => b.createdAt - a.createdAt)
        .map(storyView);
      return { schema_version: FEED_SCHEMA_VERSION, stories: items };
    },

    async createPost(accessToken: string | undefined, body: unknown) {
      const user = requireUser(accessToken);
      if (restricted.has(user.id)) {
        throw new FeedError('Hesap kısıtlı. Paylaşım incelemeye alınır.', 403);
      }
      const parsed = feedCreatePostSchema.parse(body);
      const license = checkLicenseAndSource({
        ...(parsed.license ? { license: parsed.license } : {}),
        ...(parsed.sourceUrl ? { sourceUrl: parsed.sourceUrl } : {}),
      });
      if (!license.allowed) {
        throw new FeedError(FEED_BLOCKED_MESSAGE, 422, { reasons: [license.reason] });
      }
      const consentCheck = caseShareAllowed({
        kind: parsed.kind,
        hasMedia: Boolean(parsed.uploadId),
        consent: parsed.consent,
      });
      if (!consentCheck.allowed) {
        throw new FeedError(FEED_CONSENT_MESSAGE, 422, { reasons: ['consent'] });
      }
      const media = await scanOrThrow({
        userId: user.id,
        text: `${parsed.title}\n${parsed.text}`,
        ...(parsed.uploadId ? { uploadId: parsed.uploadId } : {}),
      });
      const post: StoredPost = {
        id: randomUUID(),
        authorId: user.id,
        kind: parsed.kind,
        title: parsed.title,
        text: parsed.text,
        ...(media ? { media } : {}),
        consent: parsed.consent === true,
        license: parsed.license ?? '',
        sourceUrl: parsed.sourceUrl ?? '',
        likes: new Set(),
        saves: new Set(),
        shareCount: 0,
        createdAt: now(),
        visibility: 'visible',
        piiCleared: true,
      };
      posts.set(post.id, post);
      return postView(post, user);
    },

    async editPost(accessToken: string | undefined, postId: string, body: unknown) {
      const user = requireUser(accessToken);
      const post = posts.get(postId);
      if (!post || post.authorId !== user.id) {
        throw new FeedError('Gönderi bulunamadı', 404);
      }
      const parsed = feedEditPostSchema.parse(body);
      const nextTitle = parsed.title ?? post.title;
      const nextText = parsed.text ?? post.text;
      const nextUpload = parsed.uploadId;
      const consentCheck = caseShareAllowed({
        kind: post.kind,
        hasMedia: Boolean(nextUpload ?? post.media),
        consent: parsed.consent ?? post.consent,
      });
      if (!consentCheck.allowed) {
        throw new FeedError(FEED_CONSENT_MESSAGE, 422, { reasons: ['consent'] });
      }
      const media = await scanOrThrow({
        userId: user.id,
        text: `${nextTitle}\n${nextText}`,
        ...(nextUpload ? { uploadId: nextUpload } : {}),
      });
      post.title = nextTitle;
      post.text = nextText;
      if (media) {
        post.media = media;
      }
      if (parsed.consent === true) {
        post.consent = true;
      }
      post.piiCleared = true;
      return postView(post, user);
    },

    like(accessToken: string | undefined, postId: string) {
      const user = requireUser(accessToken);
      const post = posts.get(postId);
      if (!post || post.visibility !== 'visible') {
        throw new FeedError('Gönderi bulunamadı', 404);
      }
      const result = addLikeOnce(post.likes, user.id);
      return { schema_version: FEED_SCHEMA_VERSION, liked: true, likeCount: result.count, added: result.added };
    },

    save(accessToken: string | undefined, postId: string) {
      const user = requireUser(accessToken);
      const post = posts.get(postId);
      if (!post || post.visibility !== 'visible') {
        throw new FeedError('Gönderi bulunamadı', 404);
      }
      post.saves.add(user.id);
      return { schema_version: FEED_SCHEMA_VERSION, saved: true, saveCount: post.saves.size };
    },

    share(accessToken: string | undefined, postId: string) {
      requireUser(accessToken);
      const post = posts.get(postId);
      if (!post || post.visibility !== 'visible') {
        throw new FeedError('Gönderi bulunamadı', 404);
      }
      post.shareCount += 1;
      return { schema_version: FEED_SCHEMA_VERSION, shareCount: post.shareCount };
    },

    async comment(accessToken: string | undefined, postId: string, body: unknown) {
      const user = requireUser(accessToken);
      const post = posts.get(postId);
      if (!post || post.visibility !== 'visible') {
        throw new FeedError('Gönderi bulunamadı', 404);
      }
      if (blockedEitherWay(user.id, post.authorId)) {
        throw new FeedError(FEED_BLOCK_MESSAGE, 403);
      }
      const parsed = feedCommentSchema.parse(body);
      await scanOrThrow({ userId: user.id, text: parsed.text });
      const comment: StoredComment = {
        id: randomUUID(),
        postId,
        authorId: user.id,
        text: parsed.text,
        createdAt: now(),
        visibility: 'visible',
      };
      comments.set(comment.id, comment);
      return {
        schema_version: FEED_SCHEMA_VERSION,
        id: comment.id,
        text: comment.text,
        author: authorOf(user.id),
        createdAt: comment.createdAt,
      };
    },

    listComments(accessToken: string | undefined, postId: string) {
      const viewer = optionalUser(accessToken);
      const { blockedIds, mutedIds } = hiddenSets(viewer?.id ?? null);
      const items = [...comments.values()]
        .filter((item) => item.postId === postId)
        .filter(
          (item) =>
            !isHiddenFromViewer({
              authorId: item.authorId,
              viewerId: viewer?.id ?? null,
              blockedIds,
              mutedIds,
              visibility: item.visibility,
            }),
        )
        .filter((item) => !(viewer && blockedEitherWay(viewer.id, item.authorId)))
        .sort((a, b) => a.createdAt - b.createdAt)
        .map((item) => ({
          schema_version: FEED_SCHEMA_VERSION,
          id: item.id,
          text: item.text,
          author: authorOf(item.authorId),
          createdAt: item.createdAt,
        }));
      return { schema_version: FEED_SCHEMA_VERSION, comments: items };
    },

    async createStory(accessToken: string | undefined, body: unknown) {
      const user = requireUser(accessToken);
      const parsed = feedStorySchema.parse(body);
      const media = await scanOrThrow({
        userId: user.id,
        text: parsed.text,
        ...(parsed.uploadId ? { uploadId: parsed.uploadId } : {}),
      });
      const story: StoredStory = {
        id: randomUUID(),
        authorId: user.id,
        text: parsed.text,
        ...(media ? { media } : {}),
        createdAt: now(),
      };
      stories.set(story.id, story);
      return storyView(story);
    },

    follow(accessToken: string | undefined, body: unknown) {
      const user = requireUser(accessToken);
      const parsed = feedFollowSchema.parse(body);
      if (parsed.userId === user.id) {
        throw new FeedError('Kendinizi takip edemezsiniz', 400);
      }
      setFor(follows, user.id).add(parsed.userId);
      return { schema_version: FEED_SCHEMA_VERSION, following: true };
    },

    unfollow(accessToken: string | undefined, userId: string) {
      const user = requireUser(accessToken);
      follows.get(user.id)?.delete(userId);
      return { schema_version: FEED_SCHEMA_VERSION, following: false };
    },

    report(accessToken: string | undefined, body: unknown) {
      const user = requireUser(accessToken);
      const parsed = feedReportSchema.parse(body);
      const key = reportKey(user.id, parsed.targetType, parsed.targetId);
      if (reports.has(key)) {
        throw new FeedError(FEED_REPORT_DUP_MESSAGE, 409);
      }
      reports.add(key);
      const countKey = `${parsed.targetType}:${parsed.targetId}`;
      const next = (reportCounts.get(countKey) ?? 0) + 1;
      reportCounts.set(countKey, next);
      deps.audit.append({
        actorPseudonym: pseudonymFor(user.id),
        action: 'feed_report',
        detail: `${parsed.targetType}:${parsed.category}`,
      });
      if (parsed.category === 'pii' || shouldHideForReports(next, REPORT_HIDE_THRESHOLD)) {
        const affected = hideTarget(parsed.targetType, parsed.targetId);
        enqueue(parsed.targetType, parsed.targetId, parsed.category === 'pii' ? 'pii' : 'reports', affected);
      }
      return { schema_version: FEED_SCHEMA_VERSION, accepted: true, hidden: parsed.category === 'pii' || next >= REPORT_HIDE_THRESHOLD };
    },

    block(accessToken: string | undefined, body: unknown) {
      const user = requireUser(accessToken);
      const parsed = feedBlockSchema.parse(body);
      if (parsed.userId === user.id) {
        throw new FeedError('Kendinizi engelleyemezsiniz', 400);
      }
      setFor(blocks, user.id).add(parsed.userId);
      follows.get(user.id)?.delete(parsed.userId);
      return { schema_version: FEED_SCHEMA_VERSION, blocked: true };
    },

    unblock(accessToken: string | undefined, body: unknown) {
      const user = requireUser(accessToken);
      const parsed = feedBlockSchema.parse(body);
      blocks.get(user.id)?.delete(parsed.userId);
      return { schema_version: FEED_SCHEMA_VERSION, blocked: false };
    },

    mute(accessToken: string | undefined, body: unknown) {
      const user = requireUser(accessToken);
      const parsed = feedBlockSchema.parse(body);
      if (parsed.userId === user.id) {
        throw new FeedError('Kendinizi sessize alamazsınız', 400);
      }
      setFor(mutes, user.id).add(parsed.userId);
      return { schema_version: FEED_SCHEMA_VERSION, muted: true };
    },

    async createListing(accessToken: string | undefined, body: unknown) {
      const user = requireUser(accessToken);
      if (restricted.has(user.id)) {
        throw new FeedError('Hesap kısıtlı. Paylaşım incelemeye alınır.', 403);
      }
      const raw = body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
      if (typeof raw.condition === 'string' && !['unused', 'like_new', 'lightly_used', 'worn'].includes(raw.condition)) {
        throw new FeedError(FEED_CONDITION_REQUIRED_MESSAGE, 400);
      }
      if (raw.safetyAcknowledged !== true) {
        throw new FeedError(FEED_SAFETY_REQUIRED_MESSAGE, 400);
      }
      const parsed = feedListingSchema.parse(body);
      const defectNote = parsed.defectNote ?? '';
      const banned = scanBannedProduct(`${parsed.title}\n${parsed.text}\n${defectNote}`);
      if (banned.blocked) {
        throw new FeedError('Yasaklı ürün ilanı yayınlanamaz.', 422, { reasons: banned.kinds });
      }
      await scanOrThrow({ userId: user.id, text: `${parsed.title}\n${parsed.text}\n${defectNote}` });
      const listing: StoredListing = {
        id: randomUUID(),
        authorId: user.id,
        title: parsed.title,
        text: parsed.text,
        condition: parsed.condition,
        defectNote,
        createdAt: now(),
        visibility: 'visible',
      };
      listings.set(listing.id, listing);
      return listingView(listing);
    },

    listListings(accessToken: string | undefined) {
      const viewer = optionalUser(accessToken);
      const { blockedIds, mutedIds } = hiddenSets(viewer?.id ?? null);
      const items = [...listings.values()]
        .filter(
          (item) =>
            !isHiddenFromViewer({
              authorId: item.authorId,
              viewerId: viewer?.id ?? null,
              blockedIds,
              mutedIds,
              visibility: item.visibility,
            }),
        )
        .filter((item) => !(viewer && blockedEitherWay(viewer.id, item.authorId)))
        .map((item) => listingView(item));
      return {
        schema_version: FEED_SCHEMA_VERSION,
        listings: items,
        safetyChecklist: [...safetyChecklistIds],
      };
    },

    async sendMessage(accessToken: string | undefined, body: unknown) {
      const user = requireUser(accessToken);
      const parsed = feedMessageSchema.parse(body);
      if (blockedEitherWay(user.id, parsed.toUserId) || mutes.get(parsed.toUserId)?.has(user.id)) {
        throw new FeedError(FEED_BLOCK_MESSAGE, 403);
      }
      if (parsed.listingId) {
        const listing = listings.get(parsed.listingId);
        if (!listing || listing.visibility !== 'visible') {
          throw new FeedError('İlan bulunamadı', 404);
        }
        if (parsed.safetyAcknowledged !== true) {
          throw new FeedError(FEED_SAFETY_REQUIRED_MESSAGE, 400);
        }
        const party = listing.authorId === user.id || listing.authorId === parsed.toUserId;
        if (!party) {
          throw new FeedError('Bu ilanın alıcı veya satıcısı değilsiniz', 403);
        }
      }
      await scanOrThrow({ userId: user.id, text: parsed.text });
      const message: StoredMessage = {
        id: randomUUID(),
        fromId: user.id,
        toId: parsed.toUserId,
        text: parsed.text,
        createdAt: now(),
      };
      messages.push(message);
      return {
        schema_version: FEED_SCHEMA_VERSION,
        id: message.id,
        delivered: true,
        safetyChecklist: parsed.listingId ? [...safetyChecklistIds] : [],
      };
    },

    listMessages(accessToken: string | undefined) {
      const user = requireUser(accessToken);
      const { blockedIds, mutedIds } = hiddenSets(user.id);
      const items = messages
        .filter((item) => item.toId === user.id || item.fromId === user.id)
        .filter((item) => {
          const other = item.fromId === user.id ? item.toId : item.fromId;
          return !blockedIds.has(other) && !mutedIds.has(other) && !blockedEitherWay(user.id, other);
        })
        .map((item) => ({
          schema_version: FEED_SCHEMA_VERSION,
          id: item.id,
          fromId: item.fromId,
          toId: item.toId,
          text: item.text,
          createdAt: item.createdAt,
        }));
      return {
        schema_version: FEED_SCHEMA_VERSION,
        messages: items,
        safetyChecklist: [...safetyChecklistIds],
      };
    },

    isAcademicApproved,

    setAcademic(accessToken: string | undefined, body: unknown) {
      const admin = requireAdmin(accessToken);
      const parsed = feedAcademicSchema.parse(body);
      const target = deps.identity.store.getUserById(parsed.userId);
      if (!target) {
        throw new FeedError('Kullanıcı bulunamadı', 404);
      }
      if (parsed.approved) {
        academic.add(parsed.userId);
      } else {
        academic.delete(parsed.userId);
      }
      deps.audit.append({
        actorPseudonym: pseudonymFor(admin.id),
        action: 'feed_academic',
        detail: parsed.approved ? 'approved' : 'revoked',
      });
      return { schema_version: FEED_SCHEMA_VERSION, userId: parsed.userId, academicApproved: parsed.approved };
    },

    listQueue(accessToken: string | undefined) {
      requireAdmin(accessToken);
      return {
        schema_version: FEED_SCHEMA_VERSION,
        items: queue.filter((item) => item.open).map((item) => ({ ...item })),
        log: deps.audit.list().filter((item) => item.action.startsWith('feed_')),
      };
    },

    decide(accessToken: string | undefined, queueId: string, body: unknown) {
      const admin = requireAdmin(accessToken);
      const parsed = feedModerationDecisionSchema.parse(body);
      const item = queue.find((row) => row.id === queueId);
      if (!item || !item.open) {
        throw new FeedError('Kuyruk kaydı bulunamadı', 404);
      }
      item.open = false;
      if (parsed.decision === 'approve') {
        for (const affected of item.affected) {
          setVisibility(affected, 'visible');
        }
      }
      if (parsed.decision === 'remove') {
        for (const affected of item.affected) {
          setVisibility(affected, 'removed');
        }
      }
      const authorId = authorForQueue(item);
      if (parsed.decision === 'warn' && authorId) {
        warnings.set(authorId, (warnings.get(authorId) ?? 0) + 1);
      }
      if (parsed.decision === 'restrict' && authorId) {
        restricted.add(authorId);
      }
      deps.audit.append({
        actorPseudonym: pseudonymFor(admin.id),
        action: 'feed_decision',
        detail: parsed.decision,
      });
      return {
        schema_version: FEED_SCHEMA_VERSION,
        decision: parsed.decision,
        recorded: true,
        warningCount: authorId ? (warnings.get(authorId) ?? 0) : 0,
      };
    },

    media(accessToken: string | undefined, postId: string) {
      const viewer = optionalUser(accessToken);
      const post = posts.get(postId);
      if (!post?.media) {
        throw new FeedError('Medya bulunamadı', 404);
      }
      const { blockedIds, mutedIds } = hiddenSets(viewer?.id ?? null);
      if (
        isHiddenFromViewer({
          authorId: post.authorId,
          viewerId: viewer?.id ?? null,
          blockedIds,
          mutedIds,
          visibility: post.visibility,
        })
      ) {
        throw new FeedError('Medya bulunamadı', 404);
      }
      return {
        schema_version: FEED_SCHEMA_VERSION,
        mime: post.media.mime,
        contentBase64: Buffer.from(post.media.bytes).toString('base64'),
        piiCleared: post.piiCleared,
      };
    },

    areMutualFollowers(a: string, b: string) {
      return Boolean(follows.get(a)?.has(b) && follows.get(b)?.has(a));
    },

    isBlockedEitherWay(a: string, b: string) {
      return blockedEitherWay(a, b);
    },

    deleteByOwner(userId: string) {
      for (const [id, post] of posts) {
        if (post.authorId === userId) posts.delete(id);
      }
      for (const [id, comment] of comments) {
        if (comment.authorId === userId) comments.delete(id);
      }
      for (const [id, story] of stories) {
        if (story.authorId === userId) stories.delete(id);
      }
      for (const [id, listing] of listings) {
        if (listing.authorId === userId) listings.delete(id);
      }
    },
  };
}

export type FeedService = ReturnType<typeof createFeedService>;
