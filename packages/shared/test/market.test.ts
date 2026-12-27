import { describe, expect, it } from 'vitest';
import {
  MARKET_CONDITION_REQUIRED,
  discountIsNewProduct,
  looksLikeStoreSpoof,
  marketListingSchema,
  scanBannedProduct,
  storeUrlAllowed,
} from '../src/market.ts';

describe('market rules', () => {
  it('yasaklı ürünü yazım oyunlarıyla yakalar', () => {
    expect(scanBannedProduct('i.l.a.ç satılık').blocked).toBe(true);
    expect(scanBannedProduct('1lac kutus').blocked).toBe(true);
    expect(scanBannedProduct('k o r s a n pdf').blocked).toBe(true);
    expect(scanBannedProduct('ruhsatsız cihaz').kinds).toContain('unlicensed_device');
    expect(scanBannedProduct('tıbbi atık poşeti').kinds).toContain('waste');
    expect(scanBannedProduct('şırınga kutusu').kinds).toContain('consumable');
    expect(scanBannedProduct('Anatomi atlası az kullanılmış').blocked).toBe(false);
  });

  it('şüpheli ilanı incelemeye ayırır', () => {
    const result = scanBannedProduct('Laboratuvar kiti eğitim seti');
    expect(result.blocked).toBe(false);
    expect(result.review).toBe(true);
  });

  it('whitelist dışı ve taklit alan adını reddeder', () => {
    expect(storeUrlAllowed('https://kitap.medsight.local/atlas')).toBe(true);
    expect(storeUrlAllowed('https://indirim.example.com/atlas')).toBe(false);
    expect(storeUrlAllowed('http://kitap.medsight.local/atlas')).toBe(false);
    expect(storeUrlAllowed('https://kitap.medsight.local.evil.com/atlas')).toBe(false);
    expect(storeUrlAllowed('https://evil.com/?next=https://kitap.medsight.local/atlas')).toBe(false);
    expect(looksLikeStoreSpoof('https://kitap.medsight.local.evil.com/x')).toBe(true);
  });

  it('durum etiketsiz ilanı ve ikinci el indirimi reddeder', () => {
    const parsed = marketListingSchema.safeParse({
      schema_version: 1,
      category: 'book',
      title: 'Atlas',
      text: 'Temiz kitap',
      safetyAcknowledged: true,
    });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      expect(parsed.error.issues.some((issue) => issue.message === MARKET_CONDITION_REQUIRED || issue.path.includes('condition'))).toBe(
        true,
      );
    }
    expect(discountIsNewProduct('unused')).toBe(true);
    expect(discountIsNewProduct('like_new')).toBe(false);
  });
});
