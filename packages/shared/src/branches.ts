import { z } from 'zod';
import catalogFile from '../data/branches.json' with { type: 'json' };
import { schemaVersionSchema } from './schema-version.ts';

export const branchCategories = ['lisans', 'onlisans', 'health_worker', 'other'] as const;
export type BranchCategory = (typeof branchCategories)[number];

export const branchIdSchema = z
  .string()
  .trim()
  .min(2)
  .max(80)
  .regex(/^[a-z0-9_]+$/, 'Branş kimliği yalnızca küçük harf, rakam ve alt çizgi içerebilir');

export const branchRecordSchema = z.object({
  id: branchIdSchema,
  nameTr: z.string().trim().min(2).max(80),
  nameEn: z.string().trim().min(2).max(80),
  category: z.enum(branchCategories),
  active: z.boolean(),
});
export type BranchRecord = z.infer<typeof branchRecordSchema>;

export const branchCatalogFileSchema = z.object({
  schema_version: schemaVersionSchema,
  branches: z.array(branchRecordSchema).min(1),
});

export const branchListResponseSchema = z.object({
  schema_version: schemaVersionSchema,
  categories: z.array(z.enum(branchCategories)),
  branches: z.array(branchRecordSchema),
});
export type BranchListResponse = z.infer<typeof branchListResponseSchema>;

export const branchSuggestSchema = z.object({
  schema_version: schemaVersionSchema,
  name: z.string().trim().min(2).max(80),
  category: z.enum(branchCategories),
});
export type BranchSuggestInput = z.infer<typeof branchSuggestSchema>;

export const branchSuggestionSchema = z.object({
  schema_version: schemaVersionSchema,
  id: z.string().min(1),
  name: z.string().min(2),
  category: z.enum(branchCategories),
  status: z.enum(['inceleme_bekliyor', 'onayli', 'reddedildi']),
  ownerId: z.string().nullable(),
});
export type BranchSuggestion = z.infer<typeof branchSuggestionSchema>;

export const branchSuggestionReviewSchema = z.object({
  schema_version: schemaVersionSchema,
  suggestionId: z.string().min(1),
  decision: z.enum(['onayli', 'reddedildi']),
});

export const branchAdminUpdateSchema = z.object({
  schema_version: schemaVersionSchema,
  nameTr: z.string().trim().min(2).max(80).optional(),
  nameEn: z.string().trim().min(2).max(80).optional(),
  category: z.enum(branchCategories).optional(),
  active: z.boolean().optional(),
});

export const BRANCH_SCHEMA_VERSION = 1;

const parsedCatalog = branchCatalogFileSchema.parse(catalogFile);

export const seedBranchCatalog: BranchRecord[] = parsedCatalog.branches.map((item) => ({ ...item }));

export function branchLabel(locale: string, item: Pick<BranchRecord, 'nameTr' | 'nameEn'>): string {
  return locale === 'tr' ? item.nameTr : item.nameEn;
}

export function findBranch(catalog: readonly BranchRecord[], id: string): BranchRecord | undefined {
  return catalog.find((item) => item.id === id);
}

export function isActiveBranchId(catalog: readonly BranchRecord[], id: string): boolean {
  const item = findBranch(catalog, id);
  return Boolean(item?.active);
}

export function listActiveBranches(
  catalog: readonly BranchRecord[],
  category?: BranchCategory,
): BranchRecord[] {
  return catalog.filter((item) => item.active && (category ? item.category === category : true));
}

export function filterBranches(
  catalog: readonly BranchRecord[],
  query: string,
  category?: BranchCategory,
): BranchRecord[] {
  const needle = query.trim().toLocaleLowerCase('tr');
  const items = listActiveBranches(catalog, category);
  if (!needle) return items;
  return items.filter(
    (item) =>
      item.nameTr.toLocaleLowerCase('tr').includes(needle) ||
      item.nameEn.toLocaleLowerCase('en').includes(needle) ||
      item.id.includes(needle),
  );
}

export function slugifyBranchId(name: string): string {
  const ascii = name
    .trim()
    .toLocaleLowerCase('tr')
    .replace(/ı/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return ascii.slice(0, 80) || 'custom_branch';
}
