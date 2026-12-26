import { z } from 'zod';
import allowlistFile from '../data/source-allowlist.json' with { type: 'json' };
import evalFile from '../data/eval-set.json' with { type: 'json' };
import topicFile from '../data/topic-tree.json' with { type: 'json' };
import { checkLicenseAndSource, normalizeLicense } from './license.ts';
import { schemaVersionSchema } from './schema-version.ts';

export const trustTiers = ['resmi_kurum', 'akademik', 'diger'] as const;
export type TrustTier = (typeof trustTiers)[number];

export const sourceLanguages = ['tr', 'en'] as const;
export type SourceLanguage = (typeof sourceLanguages)[number];

export const BULK_RECORD_COST_USD = 0.002;
export const BULK_BUDGET_USD = 30;
export const FIRST_INGEST_LIMIT = 200;
export const SAMPLE_EVERY = 10;
export const TRANSLATION_LABEL_TR = 'Çeviri özeti';
export const TRANSLATION_LABEL_EN = 'Translation summary';

const topicLeafSchema = z.object({
  id: z.string().min(1),
  nameTr: z.string().min(1),
  nameEn: z.string().min(1),
  keywords: z.array(z.string().min(1)).min(1),
});

const topicNodeSchema = topicLeafSchema.extend({
  children: z.array(topicLeafSchema).optional(),
});

export type TopicNode = {
  id: string;
  nameTr: string;
  nameEn: string;
  keywords: string[];
  children?: TopicNode[] | undefined;
};

export const topicTreeFileSchema = z.object({
  schema_version: schemaVersionSchema,
  topics: z.array(topicNodeSchema).min(1),
});

export const allowlistFileSchema = z.object({
  schema_version: schemaVersionSchema,
  sources: z.array(
    z.object({
      host: z.string().min(1),
      tier: z.enum(trustTiers),
      name: z.string().min(1),
    }),
  ),
  paywallHosts: z.array(z.string().min(1)),
});

export const evalQuestionSchema = z.object({
  id: z.string().min(1),
  prompt: z.string().min(1),
  locale: z.enum(sourceLanguages),
  expectSourced: z.boolean(),
  topicId: z.string().min(1),
  mustInclude: z.array(z.string().min(1)).optional(),
});
export type EvalQuestion = z.infer<typeof evalQuestionSchema>;

export const evalSetFileSchema = z.object({
  schema_version: schemaVersionSchema,
  targetAccuracy: z.number().positive().max(1),
  firstBranch: z.string().min(1),
  questions: z.array(evalQuestionSchema).min(40).max(60),
});

export const topicCoverageSchema = z.object({
  id: z.string().min(1),
  nameTr: z.string().min(1),
  nameEn: z.string().min(1),
  sourceCount: z.number().int().nonnegative(),
  coverage: z.enum(['bos', 'kismi', 'yeterli']),
  children: z
    .array(
      z.object({
        id: z.string().min(1),
        nameTr: z.string().min(1),
        nameEn: z.string().min(1),
        sourceCount: z.number().int().nonnegative(),
        coverage: z.enum(['bos', 'kismi', 'yeterli']),
      }),
    )
    .optional(),
});
export type TopicCoverage = {
  id: string;
  nameTr: string;
  nameEn: string;
  sourceCount: number;
  coverage: 'bos' | 'kismi' | 'yeterli';
  children?: TopicCoverage[] | undefined;
};

export const topicTreeResponseSchema = z.object({
  schema_version: schemaVersionSchema,
  topics: z.array(topicCoverageSchema),
});

export const evalRunResultSchema = z.object({
  schema_version: schemaVersionSchema,
  total: z.number().int().nonnegative(),
  passed: z.number().int().nonnegative(),
  accuracy: z.number().nonnegative(),
  targetAccuracy: z.number().positive(),
  firstBranchAccuracy: z.number().nonnegative(),
  termIssues: z.array(z.string()),
});
export type EvalRunResult = z.infer<typeof evalRunResultSchema>;

export const topicTree = topicTreeFileSchema.parse(topicFile);
export const sourceAllowlist = allowlistFileSchema.parse(allowlistFile);
export const evalSet = evalSetFileSchema.parse(evalFile);

const SYNONYMS: Record<string, string[]> = {
  kalp: ['heart', 'cardiac'],
  kalbin: ['kalp', 'heart', 'cardiac'],
  kalbi: ['kalp', 'heart', 'cardiac'],
  heart: ['kalp', 'cardiac'],
  odacik: ['chamber', 'chambers', 'odacık', 'odacıkları'],
  odacık: ['chamber', 'chambers', 'odacik'],
  odaciklari: ['chamber', 'chambers', 'odacık', 'odacıkları'],
  odacıkları: ['chamber', 'chambers', 'odacik'],
  chamber: ['odacık', 'odacik', 'odacıkları'],
  chambers: ['odacık', 'odacıkları', 'odacik'],
  atriyum: ['atrium', 'atria'],
  atrium: ['atriyum'],
  ventrikul: ['ventricle', 'ventrikül'],
  ventrikül: ['ventricle', 'ventrikul'],
  ventricle: ['ventrikül', 'ventrikul'],
  brakiyal: ['brachial'],
  brachial: ['brakiyal'],
  pleksus: ['plexus'],
  plexus: ['pleksus'],
  dort: ['four', 'dört'],
  dört: ['four', 'dort'],
  four: ['dört', 'dort'],
};

const TERM_GLOSSARY: Array<{ en: string; tr: string; wrongTr: string[] }> = [
  { en: 'chamber', tr: 'odacık', wrongTr: ['oda kapısı', 'bölme kapı'] },
  { en: 'atrium', tr: 'atriyum', wrongTr: ['avlu'] },
  { en: 'ventricle', tr: 'ventrikül', wrongTr: ['karıncık kapısı'] },
  { en: 'plexus', tr: 'pleksus', wrongTr: ['örgü kablo'] },
];

export function hostFromUrl(url: string): string | null {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
}

export function matchAllowlist(url: string): { host: string; tier: TrustTier; name: string } | null {
  const host = hostFromUrl(url);
  if (!host) return null;
  const hit = sourceAllowlist.sources.find(
    (item) => host === item.host || host.endsWith(`.${item.host}`),
  );
  return hit ?? null;
}

export function isPaywalledUrl(url: string): boolean {
  const host = hostFromUrl(url);
  if (!host) return false;
  return sourceAllowlist.paywallHosts.some((item) => host === item || host.endsWith(`.${item}`));
}

export function detectLanguage(text: string): SourceLanguage {
  const sample = text.toLocaleLowerCase('tr');
  const trHits = (sample.match(/[çğıöşü]| ve | bir | için | nedir/g) ?? []).length;
  const enHits = (sample.match(/\b(the|and|of|heart|chamber|with)\b/g) ?? []).length;
  return enHits > trHits ? 'en' : 'tr';
}

export function translationLabel(questionLocale: SourceLanguage, sourceLanguage: SourceLanguage): string | undefined {
  if (questionLocale === sourceLanguage) return undefined;
  return questionLocale === 'tr' ? TRANSLATION_LABEL_TR : TRANSLATION_LABEL_EN;
}

function fold(value: string): string {
  return value
    .toLocaleLowerCase('tr')
    .replace(/ı/g, 'i')
    .replace(/ş/g, 's')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c');
}

export function tokenizeMultilingual(text: string): string[] {
  const raw = fold(text)
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((part) => part.length > 2);
  const expanded = new Set<string>();
  for (const token of raw) {
    expanded.add(token);
    for (const extra of SYNONYMS[token] ?? []) {
      expanded.add(fold(extra));
    }
  }
  return [...expanded];
}

export function multilingualScore(query: string, document: string): number {
  const q = tokenizeMultilingual(query);
  const d = new Set(tokenizeMultilingual(document));
  if (q.length === 0 || d.size === 0) return 0;
  const hits = q.filter((token) => d.has(token)).length;
  return hits / q.length;
}

export function multilingualMatch(query: string, document: string): boolean {
  return multilingualScore(query, document) >= 0.2 || tokenizeMultilingual(query).some((token) => fold(document).includes(token));
}

export function mockEmbed(text: string): number[] {
  const tokens = tokenizeMultilingual(text);
  const vector = Array.from({ length: 16 }, () => 0);
  for (const token of tokens) {
    let hash = 0;
    for (let i = 0; i < token.length; i += 1) {
      hash = (hash * 31 + token.charCodeAt(i)) >>> 0;
    }
    const slot = hash % vector.length;
    vector[slot] = (vector[slot] ?? 0) + 1;
  }
  return vector;
}

export function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i += 1) {
    const av = a[i] ?? 0;
    const bv = b[i] ?? 0;
    dot += av * bv;
    na += av * av;
    nb += bv * bv;
  }
  if (na === 0 || nb === 0) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

export function checkTermErrors(answer: string, sourceText: string, locale: SourceLanguage): string[] {
  if (locale !== 'tr') return [];
  const issues: string[] = [];
  const answerFold = fold(answer);
  const sourceFold = fold(sourceText);
  for (const term of TERM_GLOSSARY) {
    if (!sourceFold.includes(fold(term.en)) && !sourceFold.includes(fold(term.tr))) continue;
    for (const wrong of term.wrongTr) {
      if (answerFold.includes(fold(wrong))) {
        issues.push(`Terim hatası: ${term.en} → ${wrong}`);
      }
    }
  }
  return issues;
}

export function classifyBulkLicense(input: {
  license: string;
  sourceUrl: string;
  paywalled?: boolean | undefined;
}): {
  decision: 'full' | 'metadata_only' | 'hold' | 'reject';
  reason: string;
} {
  if (input.paywalled || isPaywalledUrl(input.sourceUrl)) {
    return { decision: 'metadata_only', reason: 'Ücretli kaynak; yalnızca üst veri ve bağlantı' };
  }
  const license = normalizeLicense(input.license);
  if (!license) {
    return { decision: 'hold', reason: 'Lisans belirsiz; havuza girmez' };
  }
  const check = checkLicenseAndSource({ license: input.license, sourceUrl: input.sourceUrl, paidApp: true });
  if (check.reason === 'nc_license') {
    return { decision: 'reject', reason: 'NC lisanslı içerik genel havuza alınmaz' };
  }
  if (!check.allowed) {
    return { decision: 'hold', reason: 'Lisans belirsiz; havuza girmez' };
  }
  return { decision: 'full', reason: 'ok' };
}

export function flattenTopics(nodes: TopicNode[] = topicTree.topics): TopicNode[] {
  const out: TopicNode[] = [];
  for (const node of nodes) {
    out.push(node);
    if (node.children) out.push(...flattenTopics(node.children));
  }
  return out;
}

export function topicCoverage(
  records: Array<{ title: string; excerpt: string; topic: string; status: string; metadataOnly: boolean }>,
  nodes: TopicNode[] = topicTree.topics,
): TopicCoverage[] {
  return nodes.map((node) => {
    const haystack = records.filter((record) => record.status === 'onayli' && !record.metadataOnly);
    const children = node.children ? topicCoverage(records, node.children) : undefined;
    const ownCount = haystack.filter((record) => {
      const hay = `${record.title} ${record.excerpt} ${record.topic}`.toLocaleLowerCase('tr');
      return node.keywords.some((keyword) => hay.includes(keyword.toLocaleLowerCase('tr')));
    }).length;
    const childCount = children?.reduce((sum, child) => sum + child.sourceCount, 0) ?? 0;
    const sourceCount = Math.max(ownCount, childCount);
    const coverage = sourceCount === 0 ? 'bos' : sourceCount < 3 ? 'kismi' : 'yeterli';
    return {
      id: node.id,
      nameTr: node.nameTr,
      nameEn: node.nameEn,
      sourceCount,
      coverage,
      ...(children ? { children } : {}),
    };
  });
}

export function scoreEvalAnswer(input: {
  question: EvalQuestion;
  sourced: boolean;
  text: string;
}): boolean {
  if (input.question.expectSourced !== input.sourced) return false;
  if (!input.question.expectSourced) return true;
  const hay = input.text.toLocaleLowerCase('tr');
  return (input.question.mustInclude ?? []).every((item) => hay.includes(item.toLocaleLowerCase('tr')) || multilingualMatch(item, input.text));
}
