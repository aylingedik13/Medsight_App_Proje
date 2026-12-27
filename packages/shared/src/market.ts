import { z } from 'zod';
import { listingConditions, safetyChecklistIds } from './feed.ts';
import { normalizeModerationText } from './moderation.ts';
import { schemaVersionSchema } from './schema-version.ts';

export const MARKET_SCHEMA_VERSION = 1;
export const MARKET_PAGE_SIZE = 20;
export const MARKET_TITLE_MAX = 160;
export const MARKET_TEXT_MAX = 4_000;
export const MARKET_DEFECT_MAX = 400;
export const MARKET_MESSAGE_MAX = 1_000;

export const marketCategories = ['book', 'equipment'] as const;
export type MarketCategory = (typeof marketCategories)[number];

export const bannedProductKinds = ['medicine', 'consumable', 'waste', 'unlicensed_device', 'pirated_pdf'] as const;
export type BannedProductKind = (typeof bannedProductKinds)[number];

export const marketVisibilities = ['visible', 'hidden_review', 'removed'] as const;
export type MarketVisibility = (typeof marketVisibilities)[number];

export const MARKET_BANNED_MESSAGE = 'Yasaklı ürün ilanı yayınlanamaz.';
export const MARKET_REVIEW_MESSAGE = 'İlan insan incelemesine alındı; yayınlanmadı.';
export const MARKET_CONDITION_REQUIRED = 'İlan için standart durum etiketi zorunludur.';
export const MARKET_SAFETY_REQUIRED = 'Teslimat güvenlik listesini onaylamadan devam edilemez.';
export const MARKET_ADULT_REQUIRED = 'Pazar yeri yalnızca 18 yaşını doldurmuş hesaplara açıktır.';
export const MARKET_STORE_DENIED = 'Yalnızca izinli mağaza bağlantısı açılır.';
export const MARKET_NEW_ONLY = 'İndirim yalnızca sıfır ürün içindir.';
export const MARKET_LOCATION_DENIED = 'Pazar yerinde konum kullanılmaz.';

const bannedLists: Record<BannedProductKind, readonly string[]> = {
  medicine: ['ilac', 'ilaci', 'recete', 'receteli', 'antibiyotik', 'insulin', 'morfin', 'hap satilik'],
  consumable: ['siringa', 'enjektor', 'igne ucu', 'sarf malzeme', 'steril eldiven kutu'],
  waste: ['tibbi atik', 'biyolojik atik', 'enfekte atik', 'atik poseti'],
  unlicensed_device: ['ruhsatsiz', 'ruhsatsiz cihaz', 'sahte cihaz', 'onaysiz cihaz'],
  pirated_pdf: ['korsan', 'korsan pdf', 'kacak pdf', 'crack pdf', 'pdf korsan'],
};

const reviewHints = ['numune kiti', 'laboratuvar kiti', 'pdf paket'] as const;

export const marketStoreWhitelist = [
  { id: 'kitap-egitim', host: 'kitap.medsight.local', name: 'Eğitim Kitap' },
  { id: 'ekipman-egitim', host: 'ekipman.medsight.local', name: 'Eğitim Ekipman' },
] as const;

export type MarketStore = (typeof marketStoreWhitelist)[number];

export const marketDiscountCatalog = [
  {
    id: 'disc-atlas-01',
    storeId: 'kitap-egitim',
    title: 'Anatomi atlası',
    condition: 'unused' as const,
    priceTry: 450,
    discountPercent: 15,
    url: 'https://kitap.medsight.local/atlas',
  },
  {
    id: 'disc-steto-01',
    storeId: 'ekipman-egitim',
    title: 'Eğitim stetoskopu',
    condition: 'unused' as const,
    priceTry: 890,
    discountPercent: 10,
    url: 'https://ekipman.medsight.local/stetoskop',
  },
] as const;

const idSchema = z.string().trim().min(8).max(80);

export const marketListingSchema = z.object({
  schema_version: schemaVersionSchema,
  category: z.enum(marketCategories),
  title: z.string().trim().min(1).max(MARKET_TITLE_MAX),
  text: z.string().trim().min(1).max(MARKET_TEXT_MAX),
  condition: z.enum(listingConditions, { error: MARKET_CONDITION_REQUIRED }),
  defectNote: z.string().trim().max(MARKET_DEFECT_MAX).optional(),
  safetyAcknowledged: z.literal(true, { error: MARKET_SAFETY_REQUIRED }),
  location: z.unknown().optional(),
});

export const marketMessageSchema = z
  .object({
    schema_version: schemaVersionSchema,
    toUserId: idSchema,
    listingId: idSchema,
    text: z.string().trim().min(1).max(MARKET_MESSAGE_MAX),
    safetyAcknowledged: z.literal(true, { error: MARKET_SAFETY_REQUIRED }),
  });

export const marketReportSchema = z.object({
  schema_version: schemaVersionSchema,
  listingId: idSchema,
  category: z.enum(['spam_fraud', 'banned_product', 'underage']),
});

export const marketDiscountOpenSchema = z.object({
  schema_version: schemaVersionSchema,
  discountId: z.string().trim().min(4).max(80),
  url: z.string().trim().min(8).max(500),
});

export const marketReviewSchema = z.object({
  schema_version: schemaVersionSchema,
  decision: z.enum(['approve', 'remove']),
});

export type MarketListingInput = z.infer<typeof marketListingSchema>;
export type MarketMessageInput = z.infer<typeof marketMessageSchema>;
export type MarketReportInput = z.infer<typeof marketReportSchema>;

function collapse(raw: string): string {
  return normalizeModerationText(raw).replace(/[^a-z0-9]/g, '');
}

function tokens(raw: string): string[] {
  return normalizeModerationText(raw)
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

function joinedSingles(parts: string[]): string[] {
  const joined: string[] = [];
  let run = '';
  for (const part of parts) {
    if (part.length === 1) {
      run += part;
      continue;
    }
    if (run.length >= 3) joined.push(run);
    run = '';
  }
  if (run.length >= 3) joined.push(run);
  return joined;
}

export function scanBannedProduct(text: string): {
  blocked: boolean;
  review: boolean;
  kinds: BannedProductKind[];
} {
  const kinds = new Set<BannedProductKind>();
  const parts = tokens(text);
  const collapsed = collapse(text);
  const haystacks = new Set([...parts, collapsed, ...joinedSingles(parts)]);

  for (const kind of bannedProductKinds) {
    for (const term of bannedLists[kind]) {
      const needle = collapse(term);
      if (!needle) continue;
      for (const hay of haystacks) {
        if (hay === needle || (needle.length >= 4 && hay.includes(needle))) {
          kinds.add(kind);
        }
      }
    }
  }

  const review = [...reviewHints].some((hint) => collapsed.includes(collapse(hint)));
  return { blocked: kinds.size > 0, review: kinds.size === 0 && review, kinds: [...kinds] };
}

export function whitelistHosts(): string[] {
  return marketStoreWhitelist.map((item) => item.host);
}

function hostnameOf(raw: string): string | null {
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:') return null;
    if (url.username || url.password) return null;
    const host = url.hostname.toLowerCase();
    if (!host || host.includes(':') || /[^a-z0-9.-]/.test(host) || host.startsWith('xn--')) {
      return null;
    }
    return host;
  } catch {
    return null;
  }
}

function nestedTargets(raw: string): string[] {
  try {
    const url = new URL(raw);
    const keys = ['url', 'redirect', 'next', 'target', 'dest', 'continue'];
    return keys.flatMap((key) => {
      const value = url.searchParams.get(key);
      return value ? [value] : [];
    });
  } catch {
    return [];
  }
}

export function storeUrlAllowed(raw: string, hosts: readonly string[] = whitelistHosts()): boolean {
  const host = hostnameOf(raw);
  if (!host || !hosts.includes(host)) {
    return false;
  }
  for (const nested of nestedTargets(raw)) {
    if (!storeUrlAllowed(nested, hosts)) {
      return false;
    }
  }
  return true;
}

export function looksLikeStoreSpoof(raw: string, hosts: readonly string[] = whitelistHosts()): boolean {
  const host = hostnameOf(raw);
  if (!host) {
    const lowered = raw.toLowerCase();
    return hosts.some((allowed) => lowered.includes(allowed));
  }
  if (hosts.includes(host)) {
    return nestedTargets(raw).some((nested) => !storeUrlAllowed(nested, hosts));
  }
  return hosts.some((allowed) => host === `${allowed}.evil` || host.endsWith(`.${allowed}`) || host.includes(allowed));
}

export function discountIsNewProduct(condition: string): boolean {
  return condition === 'unused';
}

export { listingConditions, safetyChecklistIds };
