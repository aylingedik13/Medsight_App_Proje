import { z } from 'zod';
import { piiScanFailedClosed, scanTextForPii } from './pii.ts';
import { schemaVersionSchema } from './schema-version.ts';

export const CASE_SCHEMA_VERSION = 1;
export const CASE_LEVELS = 3;
export const CASE_STAR_MIN = 1;
export const CASE_STAR_MAX = 5;

export const caseBranches = ['nursing', 'pharmacy', 'midwifery'] as const;
export type CaseBranch = (typeof caseBranches)[number];

export const caseStatuses = ['taslak', 'onayli'] as const;
export type CaseStatus = (typeof caseStatuses)[number];

export const caseNodeKinds = ['step', 'outcome'] as const;
export type CaseNodeKind = (typeof caseNodeKinds)[number];

export const caseDiscussionTags = [
  'temel_bilim',
  'surec_takip',
  'alternatif_yaklasim',
  'kaynak_literatur',
] as const;
export type CaseDiscussionTag = (typeof caseDiscussionTags)[number];

export const caseChoiceSchema = z.object({
  id: z.string().min(1),
  label: z.string().trim().min(1).max(240),
  nextNodeId: z.string().min(1),
  correct: z.boolean(),
});

export const caseNodeSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(caseNodeKinds),
  level: z.number().int().min(1).max(CASE_LEVELS),
  prompt: z.string().trim().min(1).max(800),
  findings: z.array(z.string().trim().min(1).max(120)).max(12),
  concurrentPick: z.number().int().min(1).max(6).optional(),
  choices: z.array(caseChoiceSchema).max(8),
  sourceChunkIds: z.array(z.string().min(1)).max(20),
  outcomeLabel: z.string().trim().min(1).max(160).optional(),
});

export const caseGraphSchema = z.object({
  schema_version: schemaVersionSchema,
  id: z.string().min(1),
  version: z.number().int().positive(),
  status: z.enum(caseStatuses),
  fictional: z.literal(true),
  expertApproved: z.boolean(),
  branch: z.enum(caseBranches),
  topic: z.string().trim().min(1).max(80),
  title: z.string().trim().min(1).max(160),
  summary: z.string().trim().min(1).max(400),
  startNodeId: z.string().min(1),
  nodes: z.array(caseNodeSchema).min(2).max(40),
  sourceDocumentId: z.string().min(1).nullable(),
  samplePath: z.array(z.string().min(1)).min(1),
});

export const caseAnswerSchema = z.object({
  schema_version: schemaVersionSchema,
  choiceIds: z.array(z.string().min(1)).min(1).max(6),
});

export const caseRateSchema = z.object({
  schema_version: schemaVersionSchema,
  stars: z.number().int().min(CASE_STAR_MIN).max(CASE_STAR_MAX),
});

export const caseCommentSchema = z.object({
  schema_version: schemaVersionSchema,
  text: z.string().trim().min(1).max(800),
  tag: z.enum(caseDiscussionTags),
});

export const caseShareSchema = z.object({
  schema_version: schemaVersionSchema,
  consent: z.literal(true),
});

export const caseDraftRequestSchema = z.object({
  schema_version: schemaVersionSchema,
  documentId: z.string().trim().min(1),
  branch: z.enum(caseBranches).optional(),
});

export const caseApproveSchema = z.object({
  schema_version: schemaVersionSchema,
  approved: z.boolean(),
});

export type CaseChoice = z.infer<typeof caseChoiceSchema>;
export type CaseNode = z.infer<typeof caseNodeSchema>;
export type CaseGraph = z.infer<typeof caseGraphSchema>;
export type CaseAnswerInput = z.infer<typeof caseAnswerSchema>;
export type CaseCommentInput = z.infer<typeof caseCommentSchema>;

export type CaseGraphIssue = {
  code: 'missing_start' | 'dead_end' | 'cycle' | 'missing_edge' | 'orphan' | 'no_outcome';
  nodeId?: string;
  message: string;
};

export type CaseTemplate = {
  branch: CaseBranch;
  title: string;
  steps: string[];
  cardPrompts: string[];
};

export type CaseDraftSource = {
  documentId: string;
  chunkId: string;
  text: string;
  branch: CaseBranch;
};

export type DailyStudySummary = {
  empty: boolean;
  solvedCount: number;
  averageStars: number | null;
  averageAccuracy: number | null;
  topTopics: string[];
  repeatedNotes: string[];
  repeatedCards: string[];
};

const namePattern =
  /\b(?:hasta\s*ad[ıi]|ad[ıi]\s*soyad[ıi]|adı|adi)\s*[:-]?\s*[A-ZÇĞİÖŞÜ][a-zçğıöşü]+(?:\s+[A-ZÇĞİÖŞÜ][a-zçğıöşü]+)+/gi;
const datePattern = /\b(?:\d{1,2}[./-]\d{1,2}[./-]\d{2,4}|\d{4}-\d{2}-\d{2})\b/g;
const institutionPattern =
  /\b(?:[A-ZÇĞİÖŞÜ][\wçğıöşü]+(?:\s+[A-ZÇĞİÖŞÜ][\wçğıöşü]+){0,3}\s+)?(?:hastanesi|üniversitesi|universitesi|kliniği|klinigi|tıp merkezi|tip merkezi)\b/gi;

export const caseTemplates: CaseTemplate[] = [
  {
    branch: 'nursing',
    title: 'Hemşirelik vaka şablonu',
    steps: ['Başvuru özeti', 'İlk bakı ve eşzamanlı işlem', 'İzlem ve kayıt', 'Sonuç ve öğrenme notu'],
    cardPrompts: ['İlk bakıda hangi kayıtlar alınır?', 'Hangi bulgu yeniden değerlendirme ister?'],
  },
  {
    branch: 'pharmacy',
    title: 'Eczacılık vaka şablonu',
    steps: ['İlaç öyküsü', 'Etkileşim ve doz kontrolü', 'Danışmanlık notu', 'Sonuç ve öğrenme notu'],
    cardPrompts: ['Reçetede hangi alanlar doğrulanır?', 'Hangi etkileşim kaydı açılır?'],
  },
  {
    branch: 'midwifery',
    title: 'Ebelik vaka şablonu',
    steps: ['Gebelik öyküsü', 'İzlem bulguları', 'Eşzamanlı destek', 'Sonuç ve öğrenme notu'],
    cardPrompts: ['İzlemde hangi kayıt tutulur?', 'Hangi durumda kıdemliye haber verilir?'],
  },
];

export function nodeMap(graph: CaseGraph): Map<string, CaseNode> {
  return new Map(graph.nodes.map((node) => [node.id, node]));
}

export function validateCaseGraph(graph: CaseGraph): CaseGraphIssue[] {
  const issues: CaseGraphIssue[] = [];
  const nodes = nodeMap(graph);
  if (!nodes.has(graph.startNodeId)) {
    issues.push({ code: 'missing_start', message: 'Başlangıç düğümü yok' });
    return issues;
  }

  for (const node of graph.nodes) {
    if (node.kind === 'outcome') {
      if (node.choices.length > 0) {
        issues.push({ code: 'dead_end', nodeId: node.id, message: 'Sonuç düğümünde seçenek olmaz' });
      }
      continue;
    }
    if (node.choices.length === 0) {
      issues.push({ code: 'dead_end', nodeId: node.id, message: 'Çıkmaz düğüm' });
    }
    for (const choice of node.choices) {
      if (!nodes.has(choice.nextNodeId)) {
        issues.push({
          code: 'missing_edge',
          nodeId: node.id,
          message: 'Dal hedefi yok',
        });
      }
    }
  }

  const visiting = new Set<string>();
  const visited = new Set<string>();
  const walk = (id: string): void => {
    if (visiting.has(id)) {
      issues.push({ code: 'cycle', nodeId: id, message: 'Döngü var' });
      return;
    }
    if (visited.has(id)) return;
    visiting.add(id);
    const node = nodes.get(id);
    if (node) {
      for (const choice of node.choices) {
        if (nodes.has(choice.nextNodeId)) walk(choice.nextNodeId);
      }
    }
    visiting.delete(id);
    visited.add(id);
  };
  walk(graph.startNodeId);

  for (const node of graph.nodes) {
    if (!visited.has(node.id)) {
      issues.push({ code: 'orphan', nodeId: node.id, message: 'Ulaşılamayan düğüm' });
    }
  }
  if (![...visited].some((id) => nodes.get(id)?.kind === 'outcome')) {
    issues.push({ code: 'no_outcome', message: 'Sonuç düğümü yok' });
  }
  return issues;
}

export function stripCaseIdentifiers(text: string): string {
  return text
    .replace(namePattern, ' ')
    .replace(datePattern, ' ')
    .replace(institutionPattern, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function sourceContainsFinding(sourceText: string, finding: string): boolean {
  return sourceText.toLocaleLowerCase('tr').includes(finding.toLocaleLowerCase('tr'));
}

export function draftFindingsGrounded(graph: CaseGraph, sourceText: string): string[] {
  const missing: string[] = [];
  for (const node of graph.nodes) {
    for (const finding of node.findings) {
      if (!sourceContainsFinding(sourceText, finding)) {
        missing.push(finding);
      }
    }
  }
  return missing;
}

export function extractFindingsFromSource(sourceText: string): string[] {
  const cleaned = stripCaseIdentifiers(sourceText);
  const sentences = cleaned
    .split(/[.!?]/)
    .map((item) => item.trim())
    .filter((item) => item.length >= 8 && item.length <= 80);
  return sentences.slice(0, 4);
}

export function buildDraftFromCaseReport(sources: CaseDraftSource[]): {
  ok: true;
  graph: CaseGraph;
  sourceText: string;
} | { ok: false; reason: 'missing_source' | 'ungrounded' | 'pii' } {
  if (sources.length === 0) {
    return { ok: false, reason: 'missing_source' };
  }
  const sourceText = sources.map((item) => item.text).join(' ');
  const scan = piiScanFailedClosed({ text: sourceText });
  if (scan.blocked || scanTextForPii(sourceText).length > 0) {
    return { ok: false, reason: 'pii' };
  }
  const cleaned = stripCaseIdentifiers(sourceText);
  const findings = extractFindingsFromSource(sourceText);
  if (findings.length === 0) {
    return { ok: false, reason: 'ungrounded' };
  }
  const chunkIds = sources.map((item) => item.chunkId);
  const branch = sources[0]?.branch ?? 'nursing';
  const graph: CaseGraph = {
    schema_version: CASE_SCHEMA_VERSION,
    id: `draft-${sources[0]?.documentId ?? 'unknown'}`,
    version: 1,
    status: 'taslak',
    fictional: true,
    expertApproved: false,
    branch,
    topic: findings[0] ?? 'vaka',
    title: 'Kaynaklı vaka taslağı',
    summary: cleaned.slice(0, 240) || findings[0] || 'Kaynak özeti',
    startNodeId: 'n1',
    sourceDocumentId: sources[0]?.documentId ?? null,
    samplePath: ['n1', 'n2', 'out-ok'],
    nodes: [
      {
        id: 'n1',
        kind: 'step',
        level: 1,
        prompt: 'Kaynak özetteki ilk bakı kaydını seçin.',
        findings,
        concurrentPick: 2,
        sourceChunkIds: chunkIds,
        choices: [
          { id: 'c1', label: findings[0] ?? 'Kayıt', nextNodeId: 'n2', correct: true },
          { id: 'c2', label: findings[1] ?? findings[0] ?? 'Kayıt', nextNodeId: 'n2', correct: true },
          { id: 'c3', label: 'Kaynakta olmayan işlem', nextNodeId: 'out-partial', correct: false },
        ],
      },
      {
        id: 'n2',
        kind: 'step',
        level: 2,
        prompt: 'İzlem için kaynakta geçen bulguyu seçin.',
        findings: findings.slice(0, 2),
        sourceChunkIds: chunkIds,
        choices: [
          { id: 'c4', label: findings[0] ?? 'Bulgu', nextNodeId: 'n3', correct: true },
          { id: 'c5', label: 'Kaynak dışı yorum', nextNodeId: 'out-partial', correct: false },
        ],
      },
      {
        id: 'n3',
        kind: 'step',
        level: 3,
        prompt: 'Öğrenme notunu kaynak özetine göre seçin.',
        findings: findings.slice(0, 1),
        sourceChunkIds: chunkIds,
        choices: [
          { id: 'c6', label: 'Kaynak özetini kaydet', nextNodeId: 'out-ok', correct: true },
          { id: 'c7', label: 'Kaynak dışı sonuç yaz', nextNodeId: 'out-partial', correct: false },
        ],
      },
      {
        id: 'out-ok',
        kind: 'outcome',
        level: 3,
        prompt: 'Eğitim senaryosu tamamlandı.',
        findings: [],
        choices: [],
        sourceChunkIds: chunkIds,
        outcomeLabel: 'Tamamlandı',
      },
      {
        id: 'out-partial',
        kind: 'outcome',
        level: 3,
        prompt: 'Eğitim senaryosu kısmi sonuçla kapandı.',
        findings: [],
        choices: [],
        sourceChunkIds: chunkIds,
        outcomeLabel: 'Kısmi sonuç',
      },
    ],
  };
  if (draftFindingsGrounded(graph, sourceText).length > 0) {
    return { ok: false, reason: 'ungrounded' };
  }
  if (validateCaseGraph(graph).length > 0) {
    return { ok: false, reason: 'ungrounded' };
  }
  return { ok: true, graph, sourceText };
}

export function scoreAnswer(node: CaseNode, choiceIds: string[]): { ok: boolean; nextNodeId: string | null } {
  if (node.kind !== 'step') {
    return { ok: false, nextNodeId: null };
  }
  const unique = [...new Set(choiceIds)];
  if (node.concurrentPick) {
    if (unique.length !== node.concurrentPick) {
      return { ok: false, nextNodeId: null };
    }
    const selected = node.choices.filter((choice) => unique.includes(choice.id));
    if (selected.length !== unique.length) {
      return { ok: false, nextNodeId: null };
    }
    const correctIds = node.choices.filter((choice) => choice.correct).map((choice) => choice.id);
    const ok = unique.every((id) => correctIds.includes(id)) && correctIds.every((id) => unique.includes(id));
    const next = selected[0]?.nextNodeId ?? null;
    const wrong = node.choices.find((choice) => !choice.correct);
    return { ok, nextNodeId: ok ? next : (wrong?.nextNodeId ?? next) };
  }
  if (unique.length !== 1) {
    return { ok: false, nextNodeId: null };
  }
  const choice = node.choices.find((item) => item.id === unique[0]);
  if (!choice) {
    return { ok: false, nextNodeId: null };
  }
  return { ok: choice.correct, nextNodeId: choice.nextNodeId };
}

export function buildDailyStudySummary(input: {
  solvedCount: number;
  stars: number[];
  accuracy: number[];
  topics: string[];
  repeatedNotes: string[];
  repeatedCards: string[];
}): DailyStudySummary {
  const empty =
    input.solvedCount === 0 &&
    input.repeatedNotes.length === 0 &&
    input.repeatedCards.length === 0;
  const average = (values: number[]): number | null => {
    if (values.length === 0) return null;
    return Math.round((values.reduce((sum, item) => sum + item, 0) / values.length) * 10) / 10;
  };
  const topicCounts = new Map<string, number>();
  for (const topic of input.topics) {
    topicCounts.set(topic, (topicCounts.get(topic) ?? 0) + 1);
  }
  const topTopics = [...topicCounts.entries()]
    .sort((left, right) => right[1] - left[1])
    .slice(0, 3)
    .map(([topic]) => topic);
  return {
    empty,
    solvedCount: input.solvedCount,
    averageStars: average(input.stars),
    averageAccuracy: average(input.accuracy),
    topTopics,
    repeatedNotes: input.repeatedNotes.slice(0, 5),
    repeatedCards: input.repeatedCards.slice(0, 5),
  };
}

export function commentHasRequiredTag(tag: unknown): tag is CaseDiscussionTag {
  return typeof tag === 'string' && (caseDiscussionTags as readonly string[]).includes(tag);
}
