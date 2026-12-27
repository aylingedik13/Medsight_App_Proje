import { z } from 'zod';
import { schemaVersionSchema } from './schema-version.ts';

export const articleFilterIds = ['sourced', 'tr', 'en', 'open'] as const;
export type ArticleFilterId = (typeof articleFilterIds)[number];

export const articleItemSchema = z.object({
  schema_version: schemaVersionSchema,
  id: z.string().min(1),
  title: z.string().min(1),
  journal: z.string(),
  year: z.number().int(),
  language: z.enum(['tr', 'en']),
  license: z.string(),
  excerpt: z.string(),
  url: z.string().min(1),
  inPool: z.boolean(),
  translationSummary: z.boolean(),
});
export type ArticleItem = z.infer<typeof articleItemSchema>;

export const articleListSchema = z.object({
  schema_version: schemaVersionSchema,
  items: z.array(articleItemSchema),
});
export type ArticleList = z.infer<typeof articleListSchema>;
