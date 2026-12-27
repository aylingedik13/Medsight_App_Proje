import { describe, expect, it } from 'vitest';
import {
  MARKET_CONDITION_REQUIRED,
  MARKET_PRICE_REQUIRED,
  discountIsNewProduct,
  looksLikeStoreSpoof,
  marketListingSchema,
  parseMarketPrice,
  scanBannedProduct,
  scanMarketPhotoPii,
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
      free: true,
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

  it('fiyatı doğrular: boş, negatif ve aşırı büyük değer geçmez', () => {
    expect(parseMarketPrice({ free: false }).ok).toBe(false);
    expect(parseMarketPrice({ free: false, priceTry: -5 }).ok).toBe(false);
    expect(parseMarketPrice({ free: false, priceTry: 100_001 }).ok).toBe(false);
    expect(parseMarketPrice({ free: false, priceTry: 80 }).ok).toBe(true);
    expect(parseMarketPrice({ free: true }).ok).toBe(true);
    const missing = marketListingSchema.safeParse({
      schema_version: 1,
      category: 'book',
      title: 'Atlas',
      text: 'Temiz kitap',
      condition: 'unused',
      safetyAcknowledged: true,
      free: false,
    });
    expect(missing.success).toBe(false);
    if (!missing.success) {
      expect(missing.error.issues.some((issue) => issue.message === MARKET_PRICE_REQUIRED || issue.path.includes('priceTry'))).toBe(
        true,
      );
    }
  });

  it('fotoğraf OCR metninde kimlik izlerini yakalar', () => {
    expect(scanMarketPhotoPii({ ocrText: 'öğrenci no 12345678' }).categories).toContain('student_id');
    expect(scanMarketPhotoPii({ ocrText: '34 ABC 123' }).categories).toContain('plate');
    expect(scanMarketPhotoPii({ ocrText: 'adı: Ayşe' }).categories).toContain('name');
    expect(scanMarketPhotoPii({ ocrText: 'Atatürk mahallesi 12' }).categories).toContain('address');
    expect(scanMarketPhotoPii({ ocrText: '05321234567' }).categories).toContain('phone');
    expect(scanMarketPhotoPii({ ocrText: '10000000146' }).categories).toContain('kimlik');
    expect(scanMarketPhotoPii({ faces: 1 }).categories).toContain('face');
    expect(scanMarketPhotoPii({ ocrText: 'anatomi atlası kapağı' }).blocked).toBe(false);
  });
});
