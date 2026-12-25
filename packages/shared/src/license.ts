export const allowedLicenses = [
  'cc0',
  'cc-by',
  'cc-by-sa',
  'public-domain',
  'mit',
  'apache-2.0',
  'official-open',
] as const;

export const blockedNcLicenses = ['cc-by-nc', 'cc-by-nc-sa', 'cc-by-nc-nd', 'cc-by-nd'] as const;

export type LicenseId = (typeof allowedLicenses)[number] | (typeof blockedNcLicenses)[number] | 'unknown';

export function normalizeLicense(raw: string | undefined): string {
  return (raw ?? '').trim().toLowerCase().replace(/\s+/g, '-');
}

export function checkLicenseAndSource(input: {
  license?: string;
  sourceUrl?: string;
  paidApp?: boolean;
}): { allowed: boolean; reason: 'ok' | 'missing_license' | 'missing_source' | 'nc_license' | 'unknown_license' } {
  const license = normalizeLicense(input.license);
  const source = (input.sourceUrl ?? '').trim();
  if (!license) {
    return { allowed: false, reason: 'missing_license' };
  }
  if (!source || !/^https?:\/\//i.test(source)) {
    return { allowed: false, reason: 'missing_source' };
  }
  if ((blockedNcLicenses as readonly string[]).includes(license) || license.includes('-nc')) {
    return { allowed: false, reason: 'nc_license' };
  }
  if (!(allowedLicenses as readonly string[]).includes(license)) {
    return { allowed: false, reason: 'unknown_license' };
  }
  if (input.paidApp && license.includes('nc')) {
    return { allowed: false, reason: 'nc_license' };
  }
  return { allowed: true, reason: 'ok' };
}
