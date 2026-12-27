import { z } from 'zod';
import { schemaVersionSchema } from './schema-version.ts';

export const ANATOMY_SCHEMA_VERSION = 1;
export const ANATOMY_MODEL_MAX_BYTES = 10 * 1024 * 1024;

export const anatomyLayerIds = ['myocardium', 'vessels', 'valves'] as const;
export type AnatomyLayerId = (typeof anatomyLayerIds)[number];

export const anatomyMatchReasons = ['matched', 'no_verified_model', 'empty_query'] as const;
export type AnatomyMatchReason = (typeof anatomyMatchReasons)[number];

export type AnatomyPin = {
  id: string;
  index: number;
  labelTr: string;
  labelEn: string;
  labelLatin?: string;
  x: number;
  y: number;
  note: string;
};

export type AnatomyLayer = {
  id: AnatomyLayerId;
  labelTr: string;
  labelEn: string;
  visible: boolean;
  opacity: number;
};

export type AnatomyModel = {
  id: string;
  titleTr: string;
  titleEn: string;
  verified: true;
  license: string;
  source: string;
  gltfAsset: string;
  byteLength: number;
  topics: string[];
  layers: AnatomyLayer[];
  pins: AnatomyPin[];
};

export type AnatomySceneState = {
  schema_version: typeof ANATOMY_SCHEMA_VERSION;
  modelId: string;
  zoom: number;
  view: '2d' | '3d';
  layers: AnatomyLayer[];
  pins: AnatomyPin[];
};

export const anatomySaveSchema = z.object({
  schema_version: schemaVersionSchema,
  modelId: z.string().trim().min(1).max(80),
  zoom: z.number().min(0.5).max(4),
  view: z.enum(['2d', '3d']),
  layers: z
    .array(
      z.object({
        id: z.enum(anatomyLayerIds),
        visible: z.boolean(),
        opacity: z.number().min(0.1).max(1),
      }),
    )
    .min(1)
    .max(8),
  pins: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(40),
        index: z.number().int().min(1).max(20),
        labelTr: z.string().trim().min(1).max(80),
        labelEn: z.string().trim().min(1).max(80),
        x: z.number().min(0).max(1),
        y: z.number().min(0).max(1),
        note: z.string().max(500),
      }),
    )
    .max(20),
});

export const anatomyMatchSchema = z.object({
  schema_version: schemaVersionSchema,
  query: z.string().trim().max(200),
});

export type AnatomySaveInput = z.infer<typeof anatomySaveSchema>;
export type AnatomyMatchInput = z.infer<typeof anatomyMatchSchema>;

const HEART_MODEL: AnatomyModel = {
  id: 'heart',
  titleTr: 'Kalp',
  titleEn: 'Heart',
  verified: true,
  license: 'CC0-1.0',
  source: 'MEDSIGHT eğitim şeması',
  gltfAsset: 'packages/shared/data/models/heart.gltf',
  byteLength: 812,
  topics: ['kalp', 'heart', 'ventrikul', 'ventrikül', 'ventricle', 'kapak', 'valve', 'aort', 'aorta'],
  layers: [
    { id: 'myocardium', labelTr: 'Kalp kası', labelEn: 'Heart muscle', visible: true, opacity: 1 },
    { id: 'vessels', labelTr: 'Damarlar', labelEn: 'Vessels', visible: true, opacity: 1 },
    { id: 'valves', labelTr: 'Kapaklar', labelEn: 'Valves', visible: true, opacity: 1 },
  ],
  pins: [
    {
      id: 'pin-lv',
      index: 1,
      labelTr: 'Sol ventrikül',
      labelEn: 'Left ventricle',
      labelLatin: 'Ventriculus sinister',
      x: 0.38,
      y: 0.42,
      note: '',
    },
    {
      id: 'pin-apex',
      index: 2,
      labelTr: 'Kalp tepesi',
      labelEn: 'Apex',
      labelLatin: 'Apex cordis',
      x: 0.62,
      y: 0.68,
      note: '',
    },
  ],
};

export function listVerifiedModels(): AnatomyModel[] {
  return [cloneModel(HEART_MODEL)];
}

export function getVerifiedModel(id: string): AnatomyModel | null {
  return id === HEART_MODEL.id ? cloneModel(HEART_MODEL) : null;
}

export function matchVerifiedModel(query: string): {
  reason: AnatomyMatchReason;
  model: AnatomyModel | null;
} {
  const normalized = normalizeQuery(query);
  if (!normalized) {
    return { reason: 'empty_query', model: null };
  }
  const hit = HEART_MODEL.topics.some((topic) => normalized.includes(topic));
  if (!hit) {
    return { reason: 'no_verified_model', model: null };
  }
  return { reason: 'matched', model: cloneModel(HEART_MODEL) };
}

export function sceneForTopic(topic: string): AnatomyModel | null {
  return matchVerifiedModel(topic).model;
}

export function detailLevel(zoom: number): 1 | 2 | 3 {
  if (zoom >= 1.8) return 3;
  if (zoom >= 1.2) return 2;
  return 1;
}

export function detailLabels(model: AnatomyModel, zoom: number, locale: 'tr' | 'en'): string[] {
  const level = detailLevel(zoom);
  if (level === 1) {
    return [locale === 'tr' ? model.titleTr : model.titleEn];
  }
  const pins = model.pins.map((pin) => {
    const label = locale === 'tr' ? pin.labelTr : pin.labelEn;
    return pin.labelLatin ? `${label} (${pin.labelLatin})` : label;
  });
  if (level === 2) {
    return pins;
  }
  const valves = locale === 'tr' ? ['Mitral kapak', 'Aort kapağı'] : ['Mitral valve', 'Aortic valve'];
  return [...pins, ...valves];
}

export function nextLayerOpacity(opacity: number): number {
  if (opacity > 0.75) return 0.5;
  if (opacity > 0.3) return 0.2;
  return 1;
}

export function canOpen3d(input: { webgl: boolean; weakDevice: boolean }): boolean {
  return input.webgl && !input.weakDevice;
}

export function defaultSceneState(model: AnatomyModel): AnatomySceneState {
  return {
    schema_version: ANATOMY_SCHEMA_VERSION,
    modelId: model.id,
    zoom: 1,
    view: '2d',
    layers: model.layers.map((layer) => ({ ...layer })),
    pins: model.pins.map((pin) => ({ ...pin })),
  };
}

export function applyAnatomySave(model: AnatomyModel, input: AnatomySaveInput): AnatomySceneState {
  if (input.modelId !== model.id) {
    throw new Error('Doğrulanmış model eşleşmedi');
  }
  return {
    schema_version: ANATOMY_SCHEMA_VERSION,
    modelId: model.id,
    zoom: input.zoom,
    view: input.view,
    layers: model.layers.map((layer) => {
      const next = input.layers.find((item) => item.id === layer.id);
      return next ? { ...layer, visible: next.visible, opacity: next.opacity } : { ...layer };
    }),
    pins: input.pins.map((pin) => ({ ...pin })),
  };
}

function cloneModel(model: AnatomyModel): AnatomyModel {
  return {
    ...model,
    topics: [...model.topics],
    layers: model.layers.map((layer) => ({ ...layer })),
    pins: model.pins.map((pin) => ({ ...pin })),
  };
}

function normalizeQuery(query: string): string {
  return query.trim().toLocaleLowerCase('tr');
}
