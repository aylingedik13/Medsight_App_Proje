import { describe, expect, it } from 'vitest';
import { checkLicenseAndSource } from '../src/license.ts';

describe('lisans ve kaynak', () => {
  it('lisanssız içeriği reddeder', () => {
    expect(checkLicenseAndSource({ sourceUrl: 'https://example.org/a' }).allowed).toBe(false);
  });

  it('kaynaksız içeriği reddeder', () => {
    expect(checkLicenseAndSource({ license: 'cc-by' }).reason).toBe('missing_source');
  });

  it('NC lisansı reddeder', () => {
    expect(
      checkLicenseAndSource({
        license: 'CC-BY-NC',
        sourceUrl: 'https://example.org/a',
      }).reason,
    ).toBe('nc_license');
  });

  it('açık lisans ve kaynağı kabul eder', () => {
    expect(
      checkLicenseAndSource({
        license: 'cc-by',
        sourceUrl: 'https://example.org/a',
      }).allowed,
    ).toBe(true);
  });
});
