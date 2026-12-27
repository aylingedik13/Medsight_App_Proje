import { z } from 'zod';
import { scanTextForPii } from './pii.ts';
import { extractPdfText } from './rag.ts';
import { schemaVersionSchema } from './schema-version.ts';
import { stripHiddenInstructions } from './sigi.ts';
import { MAX_UPLOAD_BYTES } from './upload.ts';

export const STUDY_SCHEMA_VERSION = 1;
export const MAX_STUDY_BYTES = MAX_UPLOAD_BYTES;
export const STUDY_MIN_TEXT = 24;
export const STUDY_CARD_LIMIT = 8;

export const studyItemKinds = ['kritik', 'mekanizma', 'klinik_ipucu'] as const;
export type StudyItemKind = (typeof studyItemKinds)[number];

export const studyCardFormats = ['soru_cevap', 'kavram_tanim'] as const;
export type StudyCardFormat = (typeof studyCardFormats)[number];

export const studyJobStatuses = ['queued', 'running', 'done', 'failed', 'cancelled'] as const;
export type StudyJobStatus = (typeof studyJobStatuses)[number];

export const studyRejectReasons = [
  'too_large',
  'encrypted',
  'unsupported',
  'empty_text',
  'pii',
] as const;
export type StudyRejectReason = (typeof studyRejectReasons)[number];

export const studyJobRequestSchema = z.object({
  schema_version: schemaVersionSchema,
  filename: z.string().trim().min(1).max(180),
  mime: z.enum(['application/pdf', 'text/plain']),
  contentBase64: z.string().min(8).max(12_000_000).optional(),
  text: z.string().max(200_000).optional(),
  title: z.string().trim().min(1).max(120).optional(),
});

export const studyQuizRequestSchema = z.object({
  schema_version: schemaVersionSchema,
  noteText: z.string().trim().min(1).max(20_000),
  sceneMarkers: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
});

export const studyTermRequestSchema = z.object({
  schema_version: schemaVersionSchema,
  term: z.string().trim().min(1).max(80),
  context: z.string().trim().min(1).max(20_000),
});

export const studyReviewRequestSchema = z.object({
  schema_version: schemaVersionSchema,
  remembered: z.boolean(),
});

export const studyReminderRequestSchema = z.object({
  schema_version: schemaVersionSchema,
  enabled: z.boolean(),
});

export type StudyJobRequest = z.infer<typeof studyJobRequestSchema>;
export type StudyQuizRequest = z.infer<typeof studyQuizRequestSchema>;
export type StudyTermRequest = z.infer<typeof studyTermRequestSchema>;

export type StudySummaryItem = {
  kind: StudyItemKind;
  text: string;
  page: number;
};

export type StudyCard = {
  id: string;
  format: StudyCardFormat;
  prompt: string;
  answer: string;
  page: number;
};

export type StudySummary = {
  schema_version: typeof STUDY_SCHEMA_VERSION;
  title: string;
  pageCount: number;
  examFocused: true;
  items: StudySummaryItem[];
  cards: StudyCard[];
  concepts: string[];
  educationWarning: string;
};

export type LectureInspectResult =
  | { ok: true; text: string; pageCount: number }
  | { ok: false; reason: StudyRejectReason };

const EDUCATION_WARNING = 'MEDSIGHT eğitim amaçlıdır; tanı veya tedavi koymaz.';

export function decodeBase64Bytes(value: string): Uint8Array {
  const binary = globalThis.atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function latin1FromBytes(bytes: Uint8Array): string {
  let out = '';
  for (const byte of bytes) {
    out += String.fromCharCode(byte);
  }
  return out;
}

export function inspectLectureFile(input: {
  filename: string;
  mime: string;
  bytes?: Uint8Array;
  text?: string;
}): LectureInspectResult {
  const bytes = input.bytes;
  if (bytes && bytes.byteLength > MAX_STUDY_BYTES) {
    return { ok: false, reason: 'too_large' };
  }
  const raw = bytes ? latin1FromBytes(bytes) : (input.text ?? '');
  const looksPdf =
    input.mime === 'application/pdf' ||
    input.filename.toLowerCase().endsWith('.pdf') ||
    raw.startsWith('%PDF');
  if (looksPdf) {
    if (!raw.startsWith('%PDF')) {
      return { ok: false, reason: 'unsupported' };
    }
    if (/\/Encrypt[\s/]/.test(raw) || raw.includes('/Encrypt')) {
      return { ok: false, reason: 'encrypted' };
    }
    const text = cleanStudyText(extractPdfText(raw));
    if (text.length < STUDY_MIN_TEXT) {
      return { ok: false, reason: 'empty_text' };
    }
    if (scanTextForPii(text).length > 0) {
      return { ok: false, reason: 'pii' };
    }
    return { ok: true, text, pageCount: countPdfPages(raw) };
  }
  if (input.mime !== 'text/plain' && !input.filename.toLowerCase().endsWith('.txt')) {
    return { ok: false, reason: 'unsupported' };
  }
  const text = cleanStudyText(input.text ?? raw);
  if (text.length < STUDY_MIN_TEXT) {
    return { ok: false, reason: 'empty_text' };
  }
  if (scanTextForPii(text).length > 0) {
    return { ok: false, reason: 'pii' };
  }
  return { ok: true, text, pageCount: Math.max(1, text.split(/\f/).length) };
}

export function buildStudySummary(input: {
  title: string;
  text: string;
  pageCount: number;
}): StudySummary {
  const pages = splitStudyPages(cleanStudyText(input.text), input.pageCount);
  const items: StudySummaryItem[] = [];
  const cards: StudyCard[] = [];
  const concepts = new Set<string>();

  pages.forEach((pageText, index) => {
    const page = index + 1;
    const sentences = splitSentences(pageText);
    for (const sentence of sentences) {
      if (items.length >= 12) break;
      items.push({
        kind: classifyStudySentence(sentence),
        text: sentence,
        page,
      });
    }
    for (const concept of extractConcepts(pageText)) {
      concepts.add(concept);
    }
    for (const sentence of sentences) {
      if (cards.length >= STUDY_CARD_LIMIT) break;
      cards.push(cardFromSentence(sentence, page, cards.length + 1));
    }
  });

  if (items.length === 0 && pages[0]) {
    items.push({
      kind: 'mekanizma',
      text: pages[0].slice(0, 180),
      page: 1,
    });
  }
  if (cards.length === 0 && items[0]) {
    cards.push(cardFromSentence(items[0].text, items[0].page, 1));
  }

  return {
    schema_version: STUDY_SCHEMA_VERSION,
    title: input.title.trim() || 'Ders notu',
    pageCount: Math.max(1, input.pageCount),
    examFocused: true,
    items,
    cards,
    concepts: [...concepts].slice(0, 8),
    educationWarning: EDUCATION_WARNING,
  };
}

export function quizFromNoteAndMarkers(input: {
  noteText: string;
  sceneMarkers?: string[];
}): StudyCard[] {
  const summary = buildStudySummary({
    title: 'Not sınavı',
    text: input.noteText,
    pageCount: 1,
  });
  const cards = [...summary.cards];
  for (const marker of input.sceneMarkers ?? []) {
    if (cards.length >= STUDY_CARD_LIMIT) break;
    const label = marker.trim();
    if (!label) continue;
    cards.push({
      id: `marker-${cards.length + 1}`,
      format: 'soru_cevap',
      prompt: `${label} nedir?`,
      answer: `${label} eğitim işaretidir; 3D sahne Faz 12’dedir.`,
      page: 1,
    });
  }
  return cards.slice(0, STUDY_CARD_LIMIT);
}

const LATIN_TERMS: Record<string, string> = {
  kalp: 'cor',
  heart: 'cor',
  'sol ventrikül': 'ventriculus sinister',
  'left ventricle': 'ventriculus sinister',
  aort: 'aorta',
  aorta: 'aorta',
  kapak: 'valva',
  valve: 'valva',
};

export function latinNameForTerm(term: string): string | undefined {
  return LATIN_TERMS[term.trim().toLocaleLowerCase('tr')];
}

export function explainStudyTerm(term: string, context: string): {
  term: string;
  found: boolean;
  explanation: string;
  educationWarning: string;
  generalNote?: string;
  latinName?: string;
} {
  const cleanTerm = term.trim();
  const latinName = latinNameForTerm(cleanTerm);
  const haystack = cleanStudyText(context);
  const sentence = splitSentences(haystack).find((item) =>
    item.toLocaleLowerCase('tr').includes(cleanTerm.toLocaleLowerCase('tr')),
  );
  if (!sentence) {
    return {
      term: cleanTerm,
      found: false,
      explanation: 'Bu terim yüklenen metinde yok.',
      educationWarning: EDUCATION_WARNING,
      generalNote: 'Genel bilgi, kaynak gösterilemiyor, doğrulayın',
      ...(latinName ? { latinName } : {}),
    };
  }
  return {
    term: cleanTerm,
    found: true,
    explanation: sentence,
    educationWarning: EDUCATION_WARNING,
    ...(latinName ? { latinName } : {}),
  };
}

export function nextReviewState(
  current: { intervalDays: number; ease: number; dueAt: number },
  remembered: boolean,
  now: number,
): { intervalDays: number; ease: number; dueAt: number } {
  if (!remembered) {
    return { intervalDays: 1, ease: Math.max(1.3, current.ease - 0.2), dueAt: now + 24 * 60 * 60 * 1000 };
  }
  const intervalDays = Math.max(1, Math.round(current.intervalDays * current.ease));
  return {
    intervalDays,
    ease: Math.min(2.8, current.ease + 0.05),
    dueAt: now + intervalDays * 24 * 60 * 60 * 1000,
  };
}

export function isCardDue(dueAt: number, now: number): boolean {
  return dueAt <= now;
}

function cleanStudyText(text: string): string {
  return stripHiddenInstructions(text).replace(/\s+/g, ' ').trim();
}

function countPdfPages(raw: string): number {
  const matches = raw.match(/\/Type\s*\/Page[^s]/g);
  if (matches && matches.length > 0) {
    return matches.length;
  }
  const count = raw.match(/\/Count\s+(\d+)/);
  if (count?.[1]) {
    return Math.max(1, Number(count[1]));
  }
  return 1;
}

function splitStudyPages(text: string, pageCount: number): string[] {
  const byBreak = text.split(/\f/).map((part) => part.trim()).filter(Boolean);
  if (byBreak.length > 1) {
    return byBreak;
  }
  const pages = Math.max(1, pageCount);
  if (pages === 1) {
    return [text];
  }
  const size = Math.ceil(text.length / pages);
  const out: string[] = [];
  for (let i = 0; i < pages; i += 1) {
    const slice = text.slice(i * size, (i + 1) * size).trim();
    if (slice) out.push(slice);
  }
  return out.length > 0 ? out : [text];
}

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((item) => item.trim())
    .filter((item) => item.length >= 12);
}

function classifyStudySentence(sentence: string): StudyItemKind {
  const lower = sentence.toLocaleLowerCase('tr');
  if (/(kritik|sınav|sinav|acil|kontrendik|uyarı|uyari|önemli|onemli)/.test(lower)) {
    return 'kritik';
  }
  if (/(ipucu|klinik|belirti|bulgu|hasta)/.test(lower)) {
    return 'klinik_ipucu';
  }
  return 'mekanizma';
}

function extractConcepts(text: string): string[] {
  const matches = text.match(/\b[\p{L}]{5,}\b/gu) ?? [];
  const stop = new Set(['sayfa', 'sonra', 'ancak', 'olarak', 'içinde', 'egitim', 'eğitim', 'amaçlı']);
  const unique: string[] = [];
  for (const match of matches) {
    const key = match.toLocaleLowerCase('tr');
    if (stop.has(key) || unique.includes(match)) continue;
    unique.push(match);
    if (unique.length >= 6) break;
  }
  return unique;
}

function cardFromSentence(sentence: string, page: number, index: number): StudyCard {
  const definition = sentence.split(/\s+[-:–]\s+/);
  if (definition.length >= 2 && definition[0] && definition[1]) {
    return {
      id: `card-${index}`,
      format: 'kavram_tanim',
      prompt: definition[0].trim(),
      answer: definition.slice(1).join(' ').trim(),
      page,
    };
  }
  return {
    id: `card-${index}`,
    format: 'soru_cevap',
    prompt: `${sentence.replace(/[.!?]$/, '')} — bu ifade neyi anlatır?`,
    answer: sentence,
    page,
  };
}
