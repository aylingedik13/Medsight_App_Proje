import { describe, expect, it } from 'vitest';
import {
  buildDailyStudySummary,
  buildDraftFromCaseReport,
  commentHasRequiredTag,
  draftFindingsGrounded,
  stripCaseIdentifiers,
  validateCaseGraph,
  type CaseGraph,
} from '../src/cases.ts';

function sampleGraph(overrides: Partial<CaseGraph> = {}): CaseGraph {
  return {
    schema_version: 1,
    id: 'case-sample',
    version: 1,
    status: 'onayli',
    fictional: true,
    expertApproved: true,
    branch: 'nursing',
    topic: 'gogus',
    title: 'Eğitim vakası',
    summary: 'Kurgusal başvuru özeti',
    startNodeId: 'n1',
    sourceDocumentId: null,
    samplePath: ['n1', 'out-ok'],
    nodes: [
      {
        id: 'n1',
        kind: 'step',
        level: 1,
        prompt: 'İlk kaydı seçin',
        findings: ['nabız kaydı'],
        sourceChunkIds: ['chunk-1'],
        choices: [
          { id: 'a', label: 'Nabız kaydı', nextNodeId: 'out-ok', correct: true },
          { id: 'b', label: 'Kaydı atla', nextNodeId: 'out-partial', correct: false },
        ],
      },
      {
        id: 'out-ok',
        kind: 'outcome',
        level: 1,
        prompt: 'Tamam',
        findings: [],
        choices: [],
        sourceChunkIds: ['chunk-1'],
        outcomeLabel: 'Tamamlandı',
      },
      {
        id: 'out-partial',
        kind: 'outcome',
        level: 1,
        prompt: 'Kısmi',
        findings: [],
        choices: [],
        sourceChunkIds: ['chunk-1'],
        outcomeLabel: 'Kısmi',
      },
    ],
    ...overrides,
  };
}

describe('Faz 16 vaka motoru', () => {
  it('geçerli grafiği kabul eder', () => {
    expect(validateCaseGraph(sampleGraph())).toEqual([]);
  });

  it('çıkmaz düğümü ve döngüyü reddeder', () => {
    const dead = sampleGraph({
      nodes: [
        {
          id: 'n1',
          kind: 'step',
          level: 1,
          prompt: 'Çıkmaz',
          findings: [],
          sourceChunkIds: [],
          choices: [],
        },
        {
          id: 'out-ok',
          kind: 'outcome',
          level: 1,
          prompt: 'Tamam',
          findings: [],
          choices: [],
          sourceChunkIds: [],
        },
      ],
    });
    expect(validateCaseGraph(dead).some((issue) => issue.code === 'dead_end')).toBe(true);

    const cycle = sampleGraph({
      nodes: [
        {
          id: 'n1',
          kind: 'step',
          level: 1,
          prompt: 'Bir',
          findings: [],
          sourceChunkIds: [],
          choices: [{ id: 'a', label: 'İleri', nextNodeId: 'n2', correct: true }],
        },
        {
          id: 'n2',
          kind: 'step',
          level: 2,
          prompt: 'İki',
          findings: [],
          sourceChunkIds: [],
          choices: [{ id: 'b', label: 'Geri', nextNodeId: 'n1', correct: true }],
        },
        {
          id: 'out-ok',
          kind: 'outcome',
          level: 3,
          prompt: 'Tamam',
          findings: [],
          choices: [],
          sourceChunkIds: [],
        },
      ],
    });
    expect(validateCaseGraph(cycle).some((issue) => issue.code === 'cycle')).toBe(true);
  });

  it('kimlik ayrıntılarını taslaktan çıkarır', () => {
    const cleaned = stripCaseIdentifiers(
      'Hasta adı: Ayşe Yılmaz. Tarih 12.03.2024. Ankara Hastanesi. Göğüs ağrısı kaydı tutuldu.',
    );
    expect(cleaned.includes('Ayşe')).toBe(false);
    expect(cleaned.includes('12.03.2024')).toBe(false);
    expect(cleaned.toLocaleLowerCase('tr').includes('hastane')).toBe(false);
    expect(cleaned.toLocaleLowerCase('tr').includes('göğüs')).toBe(true);
  });

  it('kaynağı olmayan vaka üretmez', () => {
    expect(buildDraftFromCaseReport([]).ok).toBe(false);
  });

  it('kaynakta olmayan klinik bulguyu taslakta bırakmaz', () => {
    const source = 'Kurgusal kayıtta nabız ve solunum sayısı yazılır. İzlem notu tutulur.';
    const draft = buildDraftFromCaseReport([
      { documentId: 'doc-1', chunkId: 'chunk-1', text: source, branch: 'nursing' },
    ]);
    expect(draft.ok).toBe(true);
    if (!draft.ok) return;
    expect(draftFindingsGrounded(draft.graph, source)).toEqual([]);
    const poisoned = {
      ...draft.graph,
      nodes: draft.graph.nodes.map((node, index) =>
        index === 0 ? { ...node, findings: [...node.findings, 'kaynakta olmayan troponin'] } : node,
      ),
    };
    expect(draftFindingsGrounded(poisoned, source)).toContain('kaynakta olmayan troponin');
  });

  it('etiketsiz yorumu kabul etmez', () => {
    expect(commentHasRequiredTag(undefined)).toBe(false);
    expect(commentHasRequiredTag('surec_takip')).toBe(true);
  });

  it('etkinlik yokken özeti boş gösterir', () => {
    const summary = buildDailyStudySummary({
      solvedCount: 0,
      stars: [],
      accuracy: [],
      topics: [],
      repeatedNotes: [],
      repeatedCards: [],
    });
    expect(summary.empty).toBe(true);
  });
});
