import { z } from 'zod';
import { ANATOMY_MODEL_MAX_BYTES } from './anatomy.ts';
import { checkLicenseAndSource } from './license.ts';

export const MODEL_SKETCH_SCHEMA_VERSION = 1;
export const MODEL_SKETCH_OFFLINE_ENABLED = false;
export const MODEL_NOTE_LIMIT = 50;
export const MODEL_NOTE_MAX_BYTES = 1_500_000;
export const MODEL_STROKE_POINT_LIMIT = 4000;
export const MODEL_STROKE_LIMIT = 200;
export const MODEL_TEXT_LIMIT = 4000;
export const MODEL_TITLE_LIMIT = 80;

export const PLANT_CELL_ATTRIBUTION =
  'Plant Cell, Color Coded by Organelle, Julian Neagu (VisionVix), CC BY 4.0, NIH 3D 3DPX-024218. Boyut için küçültülmüştür.';

export const plantCellModel = {
  id: 'nih-plant-cell',
  name: 'Plant Cell, Color Coded by Organelle',
  nameTr: 'Bitki Hücresi, Organellere Göre Renk Kodlaması',
  source: 'NIH 3D',
  sourceUrl: 'https://3d.nih.gov/entries/3DPX-024218',
  license: 'CC BY 4.0',
  licenseId: 'cc-by',
  licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
  author: 'Julian Neagu (VisionVix)',
  attribution: PLANT_CELL_ATTRIBUTION,
  byteLength: 2_300_704,
  assetPath: 'assets/models/nih-ornek/plant-cell-nih3d-small.glb',
  extensionsRequired: ['KHR_mesh_quantization'] as const,
} as const;

export type PlantCellModel = typeof plantCellModel;

export type ModelOpenResult =
  | { open: true; reason: 'ok' }
  | { open: false; reason: 'missing_license' | 'missing_source' | 'nc_license' | 'unknown_license' | 'too_large' };

export function canOpenLicensedModel(input: {
  licenseId?: string;
  sourceUrl?: string;
  byteLength: number;
}): ModelOpenResult {
  const checked = checkLicenseAndSource({
    ...(input.licenseId ? { license: input.licenseId } : {}),
    ...(input.sourceUrl ? { sourceUrl: input.sourceUrl } : {}),
    paidApp: true,
  });
  if (!checked.allowed) {
    if (checked.reason === 'ok') {
      return { open: false, reason: 'unknown_license' };
    }
    return { open: false, reason: checked.reason };
  }
  if (!Number.isFinite(input.byteLength) || input.byteLength <= 0 || input.byteLength > ANATOMY_MODEL_MAX_BYTES) {
    return { open: false, reason: 'too_large' };
  }
  return { open: true, reason: 'ok' };
}

export const sketchPointSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
});

export const sketchStrokeSchema = z.object({
  tool: z.enum(['pen', 'eraser']),
  color: z.string().min(1).max(32),
  width: z.number().positive().max(32),
  points: z.array(sketchPointSchema).max(MODEL_STROKE_POINT_LIMIT),
});

export type SketchPoint = z.infer<typeof sketchPointSchema>;
export type SketchStroke = z.infer<typeof sketchStrokeSchema>;

export type SketchHistory = {
  strokes: SketchStroke[];
  undo: SketchStroke[][];
  redo: SketchStroke[][];
};

export function emptySketchHistory(): SketchHistory {
  return { strokes: [], undo: [], redo: [] };
}

export function trimStroke(stroke: SketchStroke): SketchStroke {
  return {
    ...stroke,
    points: stroke.points.slice(0, MODEL_STROKE_POINT_LIMIT),
  };
}

export function pushStroke(history: SketchHistory, stroke: SketchStroke): SketchHistory {
  const next = trimStroke(stroke);
  if (next.points.length === 0 || history.strokes.length >= MODEL_STROKE_LIMIT) {
    return history;
  }
  return {
    strokes: [...history.strokes, next],
    undo: [...history.undo, history.strokes].slice(-40),
    redo: [],
  };
}

export function undoSketch(history: SketchHistory): SketchHistory {
  const previous = history.undo[history.undo.length - 1];
  if (!previous) return history;
  return {
    strokes: previous,
    undo: history.undo.slice(0, -1),
    redo: [...history.redo, history.strokes],
  };
}

export function redoSketch(history: SketchHistory): SketchHistory {
  const next = history.redo[history.redo.length - 1];
  if (!next) return history;
  return {
    strokes: next,
    undo: [...history.undo, history.strokes],
    redo: history.redo.slice(0, -1),
  };
}

export function clearSketch(history: SketchHistory): SketchHistory {
  if (history.strokes.length === 0) return history;
  return {
    strokes: [],
    undo: [...history.undo, history.strokes].slice(-40),
    redo: [],
  };
}

export const modelNoteSchema = z.object({
  schema_version: z.literal(MODEL_SKETCH_SCHEMA_VERSION),
  kind: z.literal('model-sketch'),
  modelId: z.string().min(1),
  modelName: z.string().min(1),
  title: z.string().max(MODEL_TITLE_LIMIT),
  text: z.string().max(MODEL_TEXT_LIMIT),
  image: z.string().max(1_200_000),
  strokes: z.array(sketchStrokeSchema).max(MODEL_STROKE_LIMIT),
  createdAt: z.number().int().nonnegative(),
  updatedAt: z.number().int().nonnegative(),
});

export type ModelNote = z.infer<typeof modelNoteSchema>;

export function encodeModelNote(note: ModelNote): string {
  return JSON.stringify(note);
}

export function parseModelNote(body: string): ModelNote | null {
  try {
    const parsed: unknown = JSON.parse(body);
    const result = modelNoteSchema.safeParse(parsed);
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

export function modelNoteByteLength(note: ModelNote): number {
  return new TextEncoder().encode(encodeModelNote(note)).length;
}

export function countModelNotes(notes: Array<{ tags: string[]; deleted?: boolean; body: string }>, modelId: string): number {
  return notes.filter((note) => {
    if (note.deleted) return false;
    const parsed = parseModelNote(note.body);
    return parsed?.modelId === modelId;
  }).length;
}

export type SaveModelNoteResult =
  | { ok: true; note: ModelNote }
  | { ok: false; reason: 'limit' | 'too_large' | 'invalid' | 'license' };

export function prepareModelNoteSave(input: {
  existingCount: number;
  isNew: boolean;
  note: ModelNote;
  licenseId?: string;
  sourceUrl?: string;
  byteLength: number;
}): SaveModelNoteResult {
  const opened = canOpenLicensedModel({
    ...(input.licenseId ? { licenseId: input.licenseId } : {}),
    ...(input.sourceUrl ? { sourceUrl: input.sourceUrl } : {}),
    byteLength: input.byteLength,
  });
  if (!opened.open) {
    return { ok: false, reason: 'license' };
  }
  const parsed = modelNoteSchema.safeParse(input.note);
  if (!parsed.success) {
    return { ok: false, reason: 'invalid' };
  }
  if (input.isNew && input.existingCount >= MODEL_NOTE_LIMIT) {
    return { ok: false, reason: 'limit' };
  }
  if (modelNoteByteLength(parsed.data) > MODEL_NOTE_MAX_BYTES) {
    return { ok: false, reason: 'too_large' };
  }
  return { ok: true, note: parsed.data };
}

export function searchModelNotes<T extends { title: string }>(notes: T[], query: string): T[] {
  const needle = query.trim().toLocaleLowerCase('tr');
  if (!needle) return notes;
  return notes.filter((note) => note.title.toLocaleLowerCase('tr').includes(needle));
}

export function groupModelNotes<T extends { modelId: string }>(notes: T[]): Record<string, T[]> {
  const groups: Record<string, T[]> = {};
  for (const note of notes) {
    const bucket = groups[note.modelId] ?? [];
    bucket.push(note);
    groups[note.modelId] = bucket;
  }
  return groups;
}

export function mergeModelNotes(local: ModelNote, remote: ModelNote): ModelNote {
  if (remote.updatedAt > local.updatedAt) return remote;
  return local;
}
