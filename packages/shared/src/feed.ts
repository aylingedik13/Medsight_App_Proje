import { z } from 'zod';
import { schemaVersionSchema } from './schema-version.ts';

export const FEED_SCHEMA_VERSION = 1;
export const STORY_TTL_MS = 24 * 60 * 60 * 1000;
export const FEED_PAGE_SIZE = 20;
export const REPORT_HIDE_THRESHOLD = 3;
export const FEED_TEXT_MAX = 4_000;
export const FEED_COMMENT_MAX = 1_000;
export const FEED_TITLE_MAX = 160;

export const feedKinds = ['case', 'animation', 'article', 'text'] as const;
export type FeedKind = (typeof feedKinds)[number];

export const feedChipsForKind = {
  case: 'case',
  animation: 'animation',
  article: 'article',
  text: 'all',
} as const;

export const reportCategories = [
  'spam_fraud',
  'pii',
  'misleading_health',
  'harassment',
  'banned_product',
] as const;
export type ReportCategory = (typeof reportCategories)[number];

export const reportTargets = ['post', 'comment', 'listing', 'profile'] as const;
export type ReportTarget = (typeof reportTargets)[number];

export const moderationDecisions = ['approve', 'remove', 'warn', 'restrict'] as const;
export type ModerationDecision = (typeof moderationDecisions)[number];

export const feedVisibilities = ['visible', 'hidden_review', 'removed'] as const;
export type FeedVisibility = (typeof feedVisibilities)[number];

export const listingConditions = ['unused', 'like_new', 'lightly_used', 'worn'] as const;
export type ListingCondition = (typeof listingConditions)[number];

export const safetyChecklistIds = ['no_card_iban', 'no_prepayment', 'public_meetup'] as const;
export type SafetyChecklistId = (typeof safetyChecklistIds)[number];

export const FEED_DEFECT_MAX = 400;

export const FEED_BLOCKED_MESSAGE =
  'İçerik yayın kapısından geçemedi. Kişisel veri, uygunsuz içerik veya lisans sorunu olabilir.';
export const FEED_VIDEO_MESSAGE = 'İlk sürümde yalnızca görsel paylaşılır. Video alınmaz.';
export const FEED_CONSENT_MESSAGE = 'Vaka görseli için rıza gerekir.';
export const FEED_REPORT_DUP_MESSAGE = 'Bu içeriği daha önce şikâyet ettiniz.';
export const FEED_BLOCK_MESSAGE = 'Bu kullanıcıya ulaşılamaz.';
export const FEED_CONDITION_REQUIRED_MESSAGE = 'İlan için standart durum etiketi zorunludur.';
export const FEED_SAFETY_REQUIRED_MESSAGE = 'Teslimat güvenlik listesini onaylamadan devam edilemez.';

const idSchema = z.string().trim().min(8).max(80);

export const feedCreatePostSchema = z.object({
  schema_version: schemaVersionSchema,
  kind: z.enum(feedKinds),
  title: z.string().trim().min(1).max(FEED_TITLE_MAX),
  text: z.string().trim().min(1).max(FEED_TEXT_MAX),
  uploadId: idSchema.optional(),
  consent: z.boolean().optional(),
  license: z.string().trim().max(40).optional(),
  sourceUrl: z.string().trim().max(500).optional(),
});

export const feedEditPostSchema = z.object({
  schema_version: schemaVersionSchema,
  title: z.string().trim().min(1).max(FEED_TITLE_MAX).optional(),
  text: z.string().trim().min(1).max(FEED_TEXT_MAX).optional(),
  uploadId: idSchema.optional(),
  consent: z.boolean().optional(),
});

export const feedCommentSchema = z.object({
  schema_version: schemaVersionSchema,
  text: z.string().trim().min(1).max(FEED_COMMENT_MAX),
});

export const feedStorySchema = z.object({
  schema_version: schemaVersionSchema,
  text: z.string().trim().min(1).max(FEED_COMMENT_MAX),
  uploadId: idSchema.optional(),
});

export const feedReportSchema = z.object({
  schema_version: schemaVersionSchema,
  targetType: z.enum(reportTargets),
  targetId: idSchema,
  category: z.enum(reportCategories),
});

export const feedBlockSchema = z.object({
  schema_version: schemaVersionSchema,
  userId: idSchema,
});

export const feedFollowSchema = z.object({
  schema_version: schemaVersionSchema,
  userId: idSchema,
});

export const feedMessageSchema = z
  .object({
    schema_version: schemaVersionSchema,
    toUserId: idSchema,
    text: z.string().trim().min(1).max(FEED_COMMENT_MAX),
    listingId: idSchema.optional(),
    safetyAcknowledged: z.boolean().optional(),
  })
  .superRefine((value, ctx) => {
    if (value.listingId && value.safetyAcknowledged !== true) {
      ctx.addIssue({
        code: 'custom',
        message: FEED_SAFETY_REQUIRED_MESSAGE,
        path: ['safetyAcknowledged'],
      });
    }
  });

export const feedListingSchema = z.object({
  schema_version: schemaVersionSchema,
  title: z.string().trim().min(1).max(FEED_TITLE_MAX),
  text: z.string().trim().min(1).max(FEED_TEXT_MAX),
  condition: z.enum(listingConditions, { error: FEED_CONDITION_REQUIRED_MESSAGE }),
  defectNote: z.string().trim().max(FEED_DEFECT_MAX).optional(),
  safetyAcknowledged: z.literal(true, { error: FEED_SAFETY_REQUIRED_MESSAGE }),
});

export const feedAcademicSchema = z.object({
  schema_version: schemaVersionSchema,
  userId: idSchema,
  approved: z.boolean(),
});

export const feedModerationDecisionSchema = z.object({
  schema_version: schemaVersionSchema,
  decision: z.enum(moderationDecisions),
  note: z.string().trim().max(400).optional(),
});

export const feedAuthorSchema = z.object({
  id: z.string().min(1),
  username: z.string().min(1),
  displayName: z.string().min(1),
  branch: z.string().min(1),
  classYear: z.number().int().nullable(),
  academicApproved: z.boolean(),
});

export const feedPostViewSchema = z.object({
  schema_version: schemaVersionSchema,
  id: z.string().min(1),
  kind: z.enum(feedKinds),
  title: z.string(),
  text: z.string(),
  author: feedAuthorSchema,
  likeCount: z.number().int().nonnegative(),
  commentCount: z.number().int().nonnegative(),
  saveCount: z.number().int().nonnegative(),
  shareCount: z.number().int().nonnegative(),
  liked: z.boolean(),
  saved: z.boolean(),
  following: z.boolean(),
  hasMedia: z.boolean(),
  sensitive: z.boolean(),
  piiCleared: z.boolean(),
  createdAt: z.number(),
  visibility: z.enum(feedVisibilities),
});

export const feedListResponseSchema = z.object({
  schema_version: schemaVersionSchema,
  items: z.array(feedPostViewSchema),
  nextCursor: z.string().nullable(),
});

export const feedStoryViewSchema = z.object({
  schema_version: schemaVersionSchema,
  id: z.string().min(1),
  text: z.string(),
  author: feedAuthorSchema,
  hasMedia: z.boolean(),
  createdAt: z.number(),
  expiresAt: z.number(),
});

export const feedStoriesResponseSchema = z.object({
  schema_version: schemaVersionSchema,
  stories: z.array(feedStoryViewSchema),
});

export type FeedCreatePost = z.infer<typeof feedCreatePostSchema>;
export type FeedEditPost = z.infer<typeof feedEditPostSchema>;
export type FeedCommentInput = z.infer<typeof feedCommentSchema>;
export type FeedStoryInput = z.infer<typeof feedStorySchema>;
export type FeedReportInput = z.infer<typeof feedReportSchema>;
export type FeedListingInput = z.infer<typeof feedListingSchema>;
export type FeedMessageInput = z.infer<typeof feedMessageSchema>;
export type FeedAuthor = z.infer<typeof feedAuthorSchema>;
export type FeedPostView = z.infer<typeof feedPostViewSchema>;
export type FeedListResponse = z.infer<typeof feedListResponseSchema>;
export type FeedStoryView = z.infer<typeof feedStoryViewSchema>;
export type FeedStoriesResponse = z.infer<typeof feedStoriesResponseSchema>;

export function storyExpired(createdAt: number, now: number, ttlMs = STORY_TTL_MS): boolean {
  return now - createdAt >= ttlMs;
}

export function addLikeOnce(likes: Set<string>, userId: string): { added: boolean; count: number } {
  const added = !likes.has(userId);
  likes.add(userId);
  return { added, count: likes.size };
}

export function reportKey(reporterId: string, targetType: ReportTarget, targetId: string): string {
  return `${reporterId}:${targetType}:${targetId}`;
}

export function shouldHideForReports(uniqueReports: number, threshold = REPORT_HIDE_THRESHOLD): boolean {
  return uniqueReports >= threshold;
}

export function isHiddenFromViewer(input: {
  authorId: string;
  viewerId: string | null;
  blockedIds: ReadonlySet<string>;
  mutedIds: ReadonlySet<string>;
  visibility: FeedVisibility;
}): boolean {
  if (input.visibility === 'removed') {
    return true;
  }
  if (input.visibility === 'hidden_review' && input.viewerId !== input.authorId) {
    return true;
  }
  if (input.viewerId && (input.blockedIds.has(input.authorId) || input.mutedIds.has(input.authorId))) {
    return true;
  }
  return false;
}

export function caseShareAllowed(input: {
  kind: FeedKind;
  hasMedia: boolean;
  consent: boolean | undefined;
}): { allowed: boolean; reason?: 'consent' } {
  if (input.kind === 'case' && input.hasMedia && input.consent !== true) {
    return { allowed: false, reason: 'consent' };
  }
  return { allowed: true };
}

export function isVideoMime(mime: string): boolean {
  return mime.startsWith('video/');
}

export function chipMatchesKind(chip: string, kind: FeedKind): boolean {
  if (chip === 'all' || chip === 'following') {
    return true;
  }
  return chip === kind;
}
