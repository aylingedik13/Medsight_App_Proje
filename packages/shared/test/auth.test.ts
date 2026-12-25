import { describe, expect, it } from 'vitest';
import { deleteRequestSchema, isReservedUsername, normalizeUsername, usernameSchema } from '../src/auth.ts';

describe('kullanıcı adı', () => {
  it('ASCII adı küçük harfe indirger', () => {
    expect(normalizeUsername('@Ayse_Med')).toBe('ayse_med');
  });

  it('I/İ/ı/i içeren adları reddeder', () => {
    expect(normalizeUsername('İrem')).toBeNull();
    expect(normalizeUsername('ayşe')).toBeNull();
    expect(usernameSchema.safeParse('Irmak').success).toBe(true);
    expect(normalizeUsername('Irmak')).toBe('irmak');
  });

  it('ayrılmış adları reddeder', () => {
    expect(isReservedUsername('admin')).toBe(true);
    expect(usernameSchema.safeParse('Sigi').success).toBe(false);
  });

  it('silme onayı 30 gün bilgisini ister', () => {
    expect(deleteRequestSchema.safeParse({ confirmed: true, acknowledgeGraceDays: 30 }).success).toBe(true);
    expect(deleteRequestSchema.safeParse({ confirmed: true }).success).toBe(false);
  });
});
