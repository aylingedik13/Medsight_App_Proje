import { describe, expect, it } from 'vitest';
import { runOpportunityScanPass } from '../src/opportunity-scan.ts';

describe('Faz 21 Ek 2 işçi tarama geçişi', () => {
  it('adayları doğrular ve onaylanmamışı yayınlamaz', () => {
    const result = runOpportunityScanPass(
      [
        {
          schema_version: 1,
          providerId: 'mock-official',
          title: 'Hemşirelik yaz bursu',
          summary: 'Başvuru için son tarih vardır.',
          sourceName: 'YÖK',
          sourceUrl: 'https://www.yok.gov.tr/firsat/hemsirelik-burs',
          officialUrl: 'https://www.yok.gov.tr/firsat/hemsirelik-burs',
          country: 'TR',
          online: false,
          feeStatus: 'free',
          deadlineAt: '2027-03-01T21:00:00.000Z',
          publishedAt: '2026-12-20T08:00:00.000Z',
          branch: 'nursing',
          department: 'student',
          lang: 'tr',
          kindHint: 'burs',
          sponsored: false,
          labeledSponsored: false,
        },
        {
          schema_version: 1,
          providerId: 'mock-shadow',
          title: 'Hızlı kabul kongresi',
          summary: 'Guaranteed acceptance, publication fee',
          sourceName: 'Unknown Congress Ltd',
          sourceUrl: 'https://fast-congress.example/call',
          officialUrl: 'https://fast-congress.example/call',
          country: 'US',
          online: true,
          feeStatus: 'paid',
          deadlineAt: '2027-06-01T00:00:00.000Z',
          publishedAt: '2026-12-16T08:00:00.000Z',
          branch: 'medicine',
          department: 'student',
          lang: 'en',
          kindHint: 'konferans',
          sponsored: false,
          labeledSponsored: false,
        },
      ],
      Date.parse('2026-12-27T12:00:00.000Z'),
    );
    expect(result.candidates.length).toBe(2);
    expect(result.published).toHaveLength(0);
    expect(result.blocked).toBeGreaterThan(0);
  });
});
