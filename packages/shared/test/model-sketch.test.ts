import { describe, expect, it } from 'vitest';
import {
  MODEL_NOTE_LIMIT,
  MODEL_SKETCH_OFFLINE_ENABLED,
  canOpenLicensedModel,
  clearSketch,
  countModelNotes,
  emptySketchHistory,
  encodeModelNote,
  groupModelNotes,
  mergeModelNotes,
  parseModelNote,
  plantCellModel,
  prepareModelNoteSave,
  pushStroke,
  redoSketch,
  searchModelNotes,
  undoSketch,
  type ModelNote,
} from '../src/model-sketch.ts';

function sample(overrides: Partial<ModelNote> = {}): ModelNote {
  return {
    schema_version: 1,
    kind: 'model-sketch',
    modelId: plantCellModel.id,
    modelName: plantCellModel.name,
    title: 'Çekirdek',
    text: 'Nükleus',
    image: 'data:image/png;base64,aaa',
    strokes: [{ tool: 'pen', color: 'ink', width: 2, points: [{ x: 1, y: 2 }] }],
    createdAt: 10,
    updatedAt: 10,
    ...overrides,
  };
}

describe('3D model notu', () => {
  it('lisanslı bitki hücresini açar', () => {
    expect(canOpenLicensedModel(plantCellModel)).toEqual({ open: true, reason: 'ok' });
  });

  it('3D çevrimdışı bayrağı varsayılan kapalıdır', () => {
    expect(MODEL_SKETCH_OFFLINE_ENABLED).toBe(false);
  });

  it('lisans veya kaynak yoksa modeli açmaz', () => {
    expect(canOpenLicensedModel({ byteLength: plantCellModel.byteLength, sourceUrl: plantCellModel.sourceUrl }).open).toBe(
      false,
    );
    expect(canOpenLicensedModel({ licenseId: 'cc-by', byteLength: plantCellModel.byteLength }).open).toBe(false);
  });

  it('geri al, ileri al ve temizle çizimi bozmaz', () => {
    let history = emptySketchHistory();
    history = pushStroke(history, { tool: 'pen', color: 'ink', width: 2, points: [{ x: 0, y: 0 }, { x: 4, y: 4 }] });
    history = pushStroke(history, { tool: 'eraser', color: 'ink', width: 8, points: [{ x: 2, y: 2 }] });
    history = undoSketch(history);
    expect(history.strokes).toHaveLength(1);
    history = redoSketch(history);
    expect(history.strokes).toHaveLength(2);
    history = clearSketch(history);
    expect(history.strokes).toHaveLength(0);
    history = undoSketch(history);
    expect(history.strokes).toHaveLength(2);
  });

  it('notu kodlar, başlığa göre arar ve modele göre gruplar', () => {
    const first = sample();
    const second = sample({ title: 'Kloroplast', updatedAt: 20 });
    const encoded = encodeModelNote(first);
    expect(parseModelNote(encoded)?.title).toBe('Çekirdek');
    expect(searchModelNotes([first, second], 'kloro')).toHaveLength(1);
    expect(groupModelNotes([first, second])[plantCellModel.id]).toHaveLength(2);
  });

  it('model başına 50 not sınırını uygular', () => {
    const result = prepareModelNoteSave({
      existingCount: MODEL_NOTE_LIMIT,
      isNew: true,
      note: sample(),
      licenseId: plantCellModel.licenseId,
      sourceUrl: plantCellModel.sourceUrl,
      byteLength: plantCellModel.byteLength,
    });
    expect(result).toEqual({ ok: false, reason: 'limit' });
  });

  it('çok büyük kaydı reddeder', () => {
    const result = prepareModelNoteSave({
      existingCount: 0,
      isNew: true,
      note: sample({ image: `data:image/png;base64,${'a'.repeat(1_200_000)}` }),
      licenseId: plantCellModel.licenseId,
      sourceUrl: plantCellModel.sourceUrl,
      byteLength: plantCellModel.byteLength,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe('invalid');
  });

  it('aynı notta daha yeni zaman damgasını tutar', () => {
    const local = sample({ title: 'eski', updatedAt: 10 });
    const remote = sample({ title: 'yeni', updatedAt: 30 });
    expect(mergeModelNotes(local, remote).title).toBe('yeni');
    expect(mergeModelNotes(remote, local).title).toBe('yeni');
  });

  it('silinmiş notu sayıya katmaz', () => {
    const body = encodeModelNote(sample());
    expect(
      countModelNotes(
        [
          { tags: ['modelSketch'], body },
          { tags: ['modelSketch'], body, deleted: true },
        ],
        plantCellModel.id,
      ),
    ).toBe(1);
  });
});
