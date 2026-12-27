import { describe, expect, it } from 'vitest';
import {
  canPublishScholarshipProvider,
  publishScholarshipProviders,
  seedScholarshipProviders,
  viewScholarshipProvider,
} from '../src/scholarship-providers.ts';

describe('Faz 21 burs veren kurum kartları', () => {
  it('yalnızca doğrulanmış https kurumları yayınlar', () => {
    const published = publishScholarshipProviders();
    expect(published.map((item) => item.id)).toEqual(['sample-provider-campus', 'sample-provider-clinic']);
    expect(published.every((item) => item.officialUrl.startsWith('https://'))).toBe(true);
    expect(published.every((item) => item.sample)).toBe(true);
    expect(published.every((item) => item.verified)).toBe(true);
  });

  it('doğrulanmamış kurumu yayınlamaz', () => {
    const raw = seedScholarshipProviders.find((item) => item.id === 'sample-provider-unverified');
    expect(raw).toBeTruthy();
    expect(canPublishScholarshipProvider(raw).ok).toBe(false);
    expect(publishScholarshipProviders().some((item) => item.id === 'sample-provider-unverified')).toBe(false);
  });

  it('etiketsiz sponsorlu kartı yayınlamaz', () => {
    expect(publishScholarshipProviders().some((item) => item.id === 'sample-provider-unlabeled')).toBe(false);
    const labeled = publishScholarshipProviders().find((item) => item.id === 'sample-provider-clinic');
    expect(labeled?.sponsored).toBe(true);
    expect(labeled?.labeledSponsored).toBe(true);
  });

  it('http bağlantıyı yayınlamaz', () => {
    const raw = seedScholarshipProviders.find((item) => item.id === 'sample-provider-http');
    expect(canPublishScholarshipProvider(raw)).toMatchObject({ ok: false, reason: 'insecure_url' });
  });

  it('öğrenci veya ödeme alanı olan kaydı reddeder', () => {
    const raw = seedScholarshipProviders[0];
    expect(
      canPublishScholarshipProvider({
        ...raw,
        studentEmail: 'ogrenci@example.edu',
      }),
    ).toMatchObject({ ok: false, reason: 'invalid' });
    expect(
      canPublishScholarshipProvider({
        ...raw,
        paymentUrl: 'https://example.edu/pay',
      }),
    ).toMatchObject({ ok: false, reason: 'invalid' });
  });

  it('dile göre örnek kurum metnini seçer', () => {
    const campus = publishScholarshipProviders()[0];
    expect(campus).toBeTruthy();
    expect(viewScholarshipProvider(campus!, 'tr').name).toBe('Örnek Kampüs Burs Masası');
    expect(viewScholarshipProvider(campus!, 'en').name).toBe('Sample Campus Scholarship Desk');
  });
});
