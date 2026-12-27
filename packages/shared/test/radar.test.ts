import { describe, expect, it } from 'vitest';
import {
  RADAR_SCHEMA_VERSION,
  canPublishRadarItem,
  formatRadarDate,
  isDeadlinePassed,
  paginateRadar,
  publishRadarCatalog,
  scanRadarCatalog,
  seedRadarCatalog,
  shouldNotifyOnce,
  isDeadlineReminderDue,
  isRadarQuietHour,
  radarMatchesBranch,
  radarNotifyDedupeKey,
  radarNotifyRoute,
  zonedOffsetMinutes,
} from '../src/radar.ts';

const now = Date.parse('2026-12-26T12:00:00.000Z');

describe('Faz 18 haber ve fırsat kuralları', () => {
  it('doğrulanmış kaynakları yayınlar, türleri ayırır', () => {
    const published = scanRadarCatalog(seedRadarCatalog, now);
    expect(published.some((item) => item.id === 'news-tr-hygiene')).toBe(true);
    expect(published.some((item) => item.kind === 'burs')).toBe(true);
    expect(published.some((item) => item.kind === 'staj')).toBe(true);
    expect(published.some((item) => item.kind === 'konferans')).toBe(true);
    expect(published.some((item) => item.kind === 'yurt_ici_duyuru')).toBe(true);
    expect(published.every((item) => item.sourceUrl.startsWith('https://'))).toBe(true);
  });

  it('doğrulanamayan haberi yayınlamaz', () => {
    const published = scanRadarCatalog(seedRadarCatalog, now);
    expect(published.some((item) => item.id === 'news-unverified')).toBe(false);
    expect(published.some((item) => item.id === 'opp-unverified')).toBe(false);
    const raw = seedRadarCatalog.find((item) => item.id === 'news-unverified');
    expect(raw).toBeTruthy();
    expect(canPublishRadarItem(raw!).ok).toBe(false);
  });

  it('sponsorlu içeriği etiketsiz yayınlamaz', () => {
    const published = scanRadarCatalog(seedRadarCatalog, now);
    expect(published.some((item) => item.id === 'news-unlabeled-ad')).toBe(false);
    const labeled = published.find((item) => item.id === 'news-sponsored');
    expect(labeled?.sponsored).toBe(true);
    expect(labeled?.labeledSponsored).toBe(true);
  });

  it('aynı haberi tekrar listemez', () => {
    const published = scanRadarCatalog(seedRadarCatalog, now);
    expect(published.filter((item) => item.fingerprint === 'who-hand-hygiene-2026')).toHaveLength(1);
  });

  it('aynı haberi iki kez bildirmez', () => {
    const seen = new Set<string>();
    expect(shouldNotifyOnce('news-tr-hygiene', seen)).toBe(true);
    seen.add('news-tr-hygiene');
    expect(shouldNotifyOnce('news-tr-hygiene', seen)).toBe(false);
  });

  it('haber ve fırsat yinelenme anahtarını ayrı tutar', () => {
    expect(radarNotifyDedupeKey('news', 'same-id')).not.toBe(radarNotifyDedupeKey('opportunity', 'same-id'));
    expect(radarNotifyRoute('news')).toBe('news');
    expect(radarNotifyRoute('opportunity')).toBe('opportunities');
  });

  it('sessiz saatleri iki kanal için hesaplar', () => {
    const night = Date.parse('2026-12-26T20:30:00.000Z');
    const noon = Date.parse('2026-12-26T12:00:00.000Z');
    expect(isRadarQuietHour(night, 'Europe/Istanbul', true)).toBe(true);
    expect(isRadarQuietHour(noon, 'Europe/Istanbul', true)).toBe(false);
    expect(isRadarQuietHour(night, 'Europe/Istanbul', false)).toBe(false);
  });

  it('yalnızca kullanıcının branşına uyan içeriği eşler', () => {
    expect(radarMatchesBranch('nursing', 'nursing')).toBe(true);
    expect(radarMatchesBranch('medicine', 'nursing')).toBe(false);
  });

  it('son başvuru hatırlatmasını süre dolmadan açar', () => {
    expect(isDeadlineReminderDue('2026-12-30T12:00:00.000Z', now)).toBe(true);
    expect(isDeadlineReminderDue('2027-03-01T21:00:00.000Z', now)).toBe(false);
    expect(isDeadlineReminderDue('2026-11-01T20:59:00.000Z', now)).toBe(false);
  });

  it('geçmiş son başvuruyu işaretler', () => {
    expect(isDeadlinePassed('2026-11-01T20:59:00.000Z', now)).toBe(true);
    expect(isDeadlinePassed('2027-03-01T21:00:00.000Z', now)).toBe(false);
    const expired = publishRadarCatalog(seedRadarCatalog, now).find((item) => item.id === 'opp-expired');
    expect(expired?.expired).toBe(true);
  });

  it('saat dilimi ve yaz saati kaymasını hesaplar', () => {
    const winter = zonedOffsetMinutes('2026-01-15T12:00:00.000Z', 'America/New_York');
    const summer = zonedOffsetMinutes('2026-07-15T12:00:00.000Z', 'America/New_York');
    expect(winter).toBe(-300);
    expect(summer).toBe(-240);
    const istanbul = formatRadarDate('2026-12-20T08:00:00.000Z', 'Europe/Istanbul', 'tr');
    const newYork = formatRadarDate('2026-12-20T08:00:00.000Z', 'America/New_York', 'en');
    expect(istanbul).not.toBe(newYork);
  });

  it('imleçle sayfalar', () => {
    const published = scanRadarCatalog(seedRadarCatalog, now).filter((item) => item.channel === 'news');
    const first = paginateRadar(published, undefined, 2);
    expect(first.items).toHaveLength(2);
    expect(first.nextCursor).toBe(first.items[1]?.id);
    const second = paginateRadar(published, first.nextCursor ?? undefined, 2);
    expect(second.items[0]?.id).not.toBe(first.items[0]?.id);
  });

  it('şema sürümü 1 ister', () => {
    expect(seedRadarCatalog.every((item) => item.schema_version === RADAR_SCHEMA_VERSION)).toBe(true);
  });
});
