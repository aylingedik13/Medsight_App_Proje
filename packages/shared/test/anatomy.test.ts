import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  ANATOMY_MODEL_MAX_BYTES,
  applyAnatomySave,
  canOpen3d,
  defaultSceneState,
  detailLabels,
  detailLevel,
  getVerifiedModel,
  buildStudySummary,
  inspectLectureFile,
  listVerifiedModels,
  matchVerifiedModel,
  nextLayerOpacity,
  sceneForTopic,
} from '../src/index.ts';

const modelDir = join(dirname(fileURLToPath(import.meta.url)), '../data/models');

describe('anatomy studio rules', () => {
  it('lisanslı doğrulanmış kalp modelini listeler', () => {
    const models = listVerifiedModels();
    expect(models).toHaveLength(1);
    expect(models[0]?.license).toBe('CC0-1.0');
    expect(models[0]?.source).toContain('MEDSIGHT');
    expect(models[0]?.byteLength).toBeLessThan(ANATOMY_MODEL_MAX_BYTES);
    const gltf = readFileSync(join(modelDir, 'heart.gltf'), 'utf8');
    expect(gltf).toContain('CC0-1.0');
    expect(Buffer.byteLength(gltf)).toBeLessThan(ANATOMY_MODEL_MAX_BYTES);
  });

  it('konuyu sahneye eşler ve uydurma model açmaz', () => {
    expect(sceneForTopic('kalp kapakları')?.id).toBe('heart');
    expect(matchVerifiedModel('karaciğer').reason).toBe('no_verified_model');
    expect(matchVerifiedModel('karaciğer').model).toBeNull();
    expect(matchVerifiedModel('').reason).toBe('empty_query');
    expect(getVerifiedModel('invented')).toBeNull();
  });

  it('yakınlaşınca ayrıntı artar ve katman opaklığı döner', () => {
    const model = getVerifiedModel('heart');
    expect(model).not.toBeNull();
    if (!model) return;
    expect(detailLevel(1)).toBe(1);
    expect(detailLevel(1.3)).toBe(2);
    expect(detailLevel(2)).toBe(3);
    expect(detailLabels(model, 2, 'tr')).toContain('Mitral kapak');
    expect(detailLabels(model, 2, 'tr').some((label) => label.includes('Ventriculus sinister'))).toBe(true);
    expect(nextLayerOpacity(1)).toBe(0.5);
    expect(nextLayerOpacity(0.5)).toBe(0.2);
    expect(nextLayerOpacity(0.2)).toBe(1);
  });

  it('WebGL yokken veya zayıf cihazda 3D açılmaz', () => {
    expect(canOpen3d({ webgl: false, weakDevice: false })).toBe(false);
    expect(canOpen3d({ webgl: true, weakDevice: true })).toBe(false);
    expect(canOpen3d({ webgl: true, weakDevice: false })).toBe(true);
  });

  it('sahne kaydı katman ve iğneleri korur', () => {
    const model = getVerifiedModel('heart');
    expect(model).not.toBeNull();
    if (!model) return;
    const state = defaultSceneState(model);
    const saved = applyAnatomySave(model, {
      schema_version: 1,
      modelId: 'heart',
      zoom: 1.4,
      view: '2d',
      layers: state.layers.map((layer) => ({
        id: layer.id,
        visible: layer.id !== 'valves',
        opacity: layer.id === 'vessels' ? 0.5 : 1,
      })),
      pins: state.pins.map((pin) => ({ ...pin, note: pin.index === 1 ? 'Sol karıncık notu' : pin.note })),
    });
    expect(saved.pins[0]?.note).toBe('Sol karıncık notu');
    expect(saved.layers.find((layer) => layer.id === 'valves')?.visible).toBe(false);
  });

  it('taranmış, parolalı ve büyük PDF özet yolunda reddedilir', () => {
    const encrypted = inspectLectureFile({
      filename: 'ders.pdf',
      mime: 'application/pdf',
      bytes: new TextEncoder().encode('%PDF-1.4 /Encrypt'),
    });
    expect(encrypted.ok).toBe(false);
    if (!encrypted.ok) expect(encrypted.reason).toBe('encrypted');

    const scanned = inspectLectureFile({
      filename: 'tarama.pdf',
      mime: 'application/pdf',
      bytes: new TextEncoder().encode('%PDF-1.4 scanned image only'),
    });
    expect(scanned.ok).toBe(false);
    if (!scanned.ok) expect(scanned.reason).toBe('empty_text');

    const huge = inspectLectureFile({
      filename: 'buyuk.pdf',
      mime: 'application/pdf',
      bytes: new Uint8Array(8 * 1024 * 1024 + 1),
    });
    expect(huge.ok).toBe(false);
    if (!huge.ok) expect(huge.reason).toBe('too_large');
  });

  it('özet maddelerini kaynak sayfaya bağlar', () => {
    const summary = buildStudySummary({
      title: 'Kalp',
      text: 'Kalp dört odacıktan oluşur. Kritik sınav noktası kapakların yönüdür.',
      pageCount: 2,
    });
    expect(summary.items.length).toBeGreaterThan(0);
    expect(summary.items.every((item) => item.page >= 1 && item.page <= 2)).toBe(true);
  });
});
