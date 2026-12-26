import { describe, expect, it } from 'vitest';
import {
  REPORT_HIDE_THRESHOLD,
  STORY_TTL_MS,
  addLikeOnce,
  caseShareAllowed,
  chipMatchesKind,
  feedCreatePostSchema,
  feedListingSchema,
  feedMessageSchema,
  feedReportSchema,
  isHiddenFromViewer,
  isVideoMime,
  reportKey,
  shouldHideForReports,
  storyExpired,
} from '../src/index.ts';

describe('Faz 14 akış kuralları', () => {
  it('hikâye 24 saat sonra düşer', () => {
    expect(storyExpired(0, STORY_TTL_MS - 1)).toBe(false);
    expect(storyExpired(0, STORY_TTL_MS)).toBe(true);
  });

  it('çift beğeni tek sayılır', () => {
    const likes = new Set<string>();
    expect(addLikeOnce(likes, 'user-aaaa').count).toBe(1);
    expect(addLikeOnce(likes, 'user-aaaa').count).toBe(1);
    expect(addLikeOnce(likes, 'user-bbbb').count).toBe(2);
  });

  it('aynı kişi aynı içeriği ikinci kez şikâyet anahtarı üretir', () => {
    expect(reportKey('u1', 'post', 'post-1111')).toBe(reportKey('u1', 'post', 'post-1111'));
    expect(reportKey('u1', 'post', 'post-1111')).not.toBe(reportKey('u2', 'post', 'post-1111'));
  });

  it('yüksek şikâyette gizleme eşiği çalışır', () => {
    expect(shouldHideForReports(REPORT_HIDE_THRESHOLD - 1)).toBe(false);
    expect(shouldHideForReports(REPORT_HIDE_THRESHOLD)).toBe(true);
  });

  it('engellenen ve sessize alınan yazar gizlenir', () => {
    expect(
      isHiddenFromViewer({
        authorId: 'author-1',
        viewerId: 'viewer-1',
        blockedIds: new Set(['author-1']),
        mutedIds: new Set(),
        visibility: 'visible',
      }),
    ).toBe(true);
    expect(
      isHiddenFromViewer({
        authorId: 'author-1',
        viewerId: 'viewer-1',
        blockedIds: new Set(),
        mutedIds: new Set(['author-1']),
        visibility: 'visible',
      }),
    ).toBe(true);
    expect(
      isHiddenFromViewer({
        authorId: 'author-1',
        viewerId: 'viewer-1',
        blockedIds: new Set(),
        mutedIds: new Set(),
        visibility: 'hidden_review',
      }),
    ).toBe(true);
  });

  it('vaka görseli rıza olmadan geçmez', () => {
    expect(caseShareAllowed({ kind: 'case', hasMedia: true, consent: false }).allowed).toBe(false);
    expect(caseShareAllowed({ kind: 'case', hasMedia: true, consent: true }).allowed).toBe(true);
    expect(caseShareAllowed({ kind: 'animation', hasMedia: true, consent: undefined }).allowed).toBe(true);
  });

  it('video mime reddedilir, çip türe uyar', () => {
    expect(isVideoMime('video/mp4')).toBe(true);
    expect(isVideoMime('image/jpeg')).toBe(false);
    expect(chipMatchesKind('case', 'case')).toBe(true);
    expect(chipMatchesKind('article', 'case')).toBe(false);
    expect(chipMatchesKind('following', 'animation')).toBe(true);
  });

  it('gönderi ve şikâyet şeması doğrulanır', () => {
    expect(
      feedCreatePostSchema.safeParse({
        schema_version: 1,
        kind: 'article',
        title: 'Kalp döngüsü',
        text: 'Eğitim amaçlı özet.',
        license: 'cc-by',
        sourceUrl: 'https://example.edu/kalp',
      }).success,
    ).toBe(true);
    expect(
      feedReportSchema.safeParse({
        schema_version: 1,
        targetType: 'post',
        targetId: 'post-1111',
        category: 'pii',
      }).success,
    ).toBe(true);
    expect(
      feedReportSchema.safeParse({
        schema_version: 1,
        targetType: 'post',
        targetId: 'post-1111',
        category: 'unknown',
      }).success,
    ).toBe(false);
  });
});

describe('Faz 15 ilan ve güvenlik kuralları', () => {
  it('ilan serbest durum metnini reddeder', () => {
    expect(
      feedListingSchema.safeParse({
        schema_version: 1,
        title: 'Kitap',
        text: 'Anatomi atlası',
        condition: 'az kullanılmış',
        safetyAcknowledged: true,
      }).success,
    ).toBe(false);
    expect(
      feedListingSchema.safeParse({
        schema_version: 1,
        title: 'Kitap',
        text: 'Anatomi atlası',
        condition: 'worn',
        safetyAcknowledged: true,
      }).success,
    ).toBe(true);
  });

  it('ilan mesajı güvenlik onayı olmadan geçmez', () => {
    expect(
      feedMessageSchema.safeParse({
        schema_version: 1,
        toUserId: 'user-bbbb',
        text: 'İlan duruyor mu?',
        listingId: 'listing-01',
      }).success,
    ).toBe(false);
    expect(
      feedMessageSchema.safeParse({
        schema_version: 1,
        toUserId: 'user-bbbb',
        text: 'İlan duruyor mu?',
        listingId: 'listing-01',
        safetyAcknowledged: true,
      }).success,
    ).toBe(true);
  });
});
