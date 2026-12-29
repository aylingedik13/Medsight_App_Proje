import {
  MODEL_NOTE_LIMIT,
  MODEL_SKETCH_OFFLINE_ENABLED,
  canOpenLicensedModel,
  clearSketch,
  countModelNotes,
  emptySketchHistory,
  encodeModelNote,
  parseModelNote,
  plantCellModel,
  prepareModelNoteSave,
  pushStroke,
  radius,
  redoSketch,
  searchModelNotes,
  spacing,
  touchTarget,
  typography,
  undoSketch,
  type ModelNote,
  type SketchHistory,
  type SketchStroke,
  type ThemeTokens,
} from '@medsight/shared';
import { memo, useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  Share,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';

import { AppButton } from '@/components/ui/app-button';
import { AppText } from '@/components/ui/app-text';
import { SceneAttributionText, SceneInfoButton, SceneInfoPanel } from '@/components/ui/scene-info-panel';
import { useCopy } from '@/i18n/use-copy';
import { PlantCellStage } from '@/screens/plant-cell-stage';
import {
  PLANT_ZOOM_MAX,
  PLANT_ZOOM_MIN,
  bindStageControls,
  clampPan,
  clampZoom,
  pinchDistance,
  stepRotation,
  touchMidpoint,
  type StageDomNode,
} from '@/screens/scene-gestures';
import {
  EDITOR_ZOOM_MAX,
  EDITOR_ZOOM_MIN,
  bindEditorPanControls,
  clampEditorPan,
  composeSketchImage,
  fitSketchSurface,
  fitStageBox,
  lockSketchSurface,
  sketchPointFromEvent,
  webSketchLockStyle,
  type SketchSurfaceBox,
} from '@/screens/sketch-surface';
import { recordDevError, recordDevStep } from '@/state/dev-error';
import { useAppStore } from '@/state/app-store';
import { useDetailBack } from '@/state/use-detail-back';
import { getNotesVault } from '@/vault/runtime';
import { syncNotesVault } from '@/vault/sync';

type ListedNote = ModelNote & { vaultId: string };

type EditorState = {
  id: string | null;
  title: string;
  text: string;
  image: string;
  history: SketchHistory;
  createdAt: number;
  frameWidth: number;
  frameHeight: number;
};

function densifyStrokes(strokes: SketchStroke[]): SketchStroke[] {
  return strokes.map((stroke) => ({
    ...stroke,
    points: densify(stroke.points),
  }));
}

function densify(points: Array<{ x: number; y: number }>): Array<{ x: number; y: number }> {
  const dense: Array<{ x: number; y: number }> = [];
  for (let index = 0; index < points.length; index += 1) {
    const current = points[index];
    if (!current) continue;
    dense.push(current);
    const next = points[index + 1];
    if (!next) continue;
    const distance = Math.hypot(next.x - current.x, next.y - current.y);
    const steps = Math.max(1, Math.ceil(distance / (distance > 2 || current.x > 1 || current.y > 1 ? 3 : 0.008)));
    for (let step = 1; step < steps; step += 1) {
      dense.push({
        x: current.x + ((next.x - current.x) * step) / steps,
        y: current.y + ((next.y - current.y) * step) / steps,
      });
    }
  }
  return dense;
}

const PlantCellNotesList = memo(function PlantCellNotesList({
  tokens,
  notes,
  locale,
  fontScale,
  onOpen,
}: {
  tokens: ThemeTokens;
  notes: ListedNote[];
  locale: string;
  fontScale: number;
  onOpen: (note: ListedNote) => void;
}) {
  const { t } = useCopy();
  const [query, setQuery] = useState('');
  const visibleNotes = searchModelNotes(notes, query);
  const inputTextStyle = {
    fontSize: typography.size.md * fontScale,
    lineHeight: typography.lineHeight.md * fontScale,
    fontFamily: 'IBMPlexSans-Regular',
  };
  return (
    <View style={{ gap: spacing.sm }}>
      <AppText tokens={tokens} weight="semibold">
        {t('plantCellNotes')} ({notes.length}/{MODEL_NOTE_LIMIT})
      </AppText>
      <TextInput
        accessibilityLabel={t('sketchSearch')}
        value={query}
        onChangeText={setQuery}
        placeholder={t('sketchSearch')}
        placeholderTextColor={tokens.muted}
        style={{
          minHeight: touchTarget,
          borderWidth: 1,
          borderColor: tokens.border,
          borderRadius: radius.md,
          color: tokens.text,
          paddingHorizontal: spacing.md,
          ...inputTextStyle,
        }}
      />
      {visibleNotes.length === 0 ? (
        <AppText tokens={tokens} tone="muted">
          {t('sketchEmpty')}
        </AppText>
      ) : (
        visibleNotes.map((note) => (
          <Pressable
            key={note.vaultId}
            accessibilityRole="button"
            accessibilityLabel={note.title}
            onPress={() => onOpen(note)}
            style={{
              minHeight: touchTarget,
              padding: spacing.md,
              borderRadius: radius.md,
              backgroundColor: tokens.surface,
            }}
          >
            <AppText tokens={tokens} weight="semibold">
              {note.title}
            </AppText>
            <AppText tokens={tokens} tone="muted">
              {note.modelName} · {new Date(note.createdAt).toLocaleDateString(locale === 'en' ? 'en' : 'tr')}
            </AppText>
          </Pressable>
        ))
      )}
    </View>
  );
});

export function PlantCellScreen({ tokens }: { tokens: ThemeTokens }) {
  const { t, locale } = useCopy();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const connection = useAppStore((state) => state.connection);
  const fontScale = useAppStore((state) => state.fontScale);
  const openNoteId = useAppStore((state) => state.plantCellNoteId);
  const openPlantCell = useAppStore((state) => state.openPlantCell);
  const inputTextStyle = {
    fontSize: typography.size.md * fontScale,
    lineHeight: typography.lineHeight.md * fontScale,
    fontFamily: 'IBMPlexSans-Regular',
  };
  const noteFieldMinHeight = typography.lineHeight.md * fontScale * 4 + spacing.md;
  const [rotation, setRotation] = useState<[number, number, number]>([0, 0, 0]);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [notes, setNotes] = useState<ListedNote[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [heldDraft, setHeldDraft] = useState<EditorState | null>(null);
  const [imageNatural, setImageNatural] = useState({ width: 4, height: 3 });
  const [editorWidth, setEditorWidth] = useState(0);
  const [stageAvailWidth, setStageAvailWidth] = useState(0);
  const [editorZoom, setEditorZoom] = useState(1);
  const [editorPan, setEditorPan] = useState({ x: 0, y: 0 });
  const [notesReady, setNotesReady] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [tool, setTool] = useState<'pen' | 'eraser'>('pen');
  const [color, setColor] = useState<string>(tokens.text);
  const [width, setWidth] = useState(3);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const captureRef = useRef<(() => Promise<string>) | null>(null);
  const [stageReady, setStageReady] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const strokeGestureRef = useRef({ points: [] as Array<{ x: number; y: number }> });
  const editorPanModeRef = useRef(false);
  const editorPanStartRef = useRef({ x: 0, y: 0, panX: 0, panY: 0 });
  const pinchGestureRef = useRef({ distance: 0, midX: 0, midY: 0, panX: 0, panY: 0, lastDx: 0, lastDy: 0 });
  const zoomRef = useRef(1);
  const panRef = useRef({ x: 0, y: 0 });
  const persistTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const persistDraftRef = useRef<(next: EditorState) => void>(() => undefined);
  const surfaceSizeRef = useRef({ width: 1, height: 1 });
  const imageSizeRef = useRef({ width: 4, height: 3 });
  const editorZoomRef = useRef(1);
  const editorPanRef = useRef({ x: 0, y: 0 });
  const stageBoxRef = useRef({ width: 4, height: 3 });
  const drawSurfaceRef = useRef<ComponentRef<typeof View>>(null);
  const editorScrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  useEffect(() => {
    return () => {
      if (persistTimer.current) clearTimeout(persistTimer.current);
    };
  }, []);
  useEffect(() => {
    zoomRef.current = zoom;
    panRef.current = pan;
  }, [zoom, pan]);
  const stageRef = useRef<ComponentRef<typeof View>>(null);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const opened = canOpenLicensedModel(plantCellModel);

  const resetEditorView = useCallback(() => {
    setEditorZoom(1);
    setEditorPan({ x: 0, y: 0 });
    editorZoomRef.current = 1;
    editorPanRef.current = { x: 0, y: 0 };
  }, []);

  const loadNotes = useCallback(async () => {
    const vault = await getNotesVault();
    const listed = await vault.list();
    const parsed = listed
      .map((note) => {
        const body = parseModelNote(note.body);
        return body ? { ...body, vaultId: note.id, title: note.title } : null;
      })
      .filter((note): note is ListedNote => note !== null);
    setNotes(parsed);
    return listed;
  }, []);

  const restoreDraft = useCallback(async () => {
    if (!MODEL_SKETCH_OFFLINE_ENABLED) return;
    const vault = await getNotesVault();
    const drafts = await vault.listDrafts();
    const draft = drafts.find((item) => parseModelNote(item.body)?.modelId === plantCellModel.id);
    const body = draft ? parseModelNote(draft.body) : null;
    if (!body) return;
    setImageNatural({ width: 4, height: 3 });
    resetEditorView();
    setEditor({
      id: null,
      title: body.title,
      text: body.text,
      image: body.image,
      history: { strokes: body.strokes, undo: [], redo: [] },
      createdAt: body.createdAt,
      frameWidth: stageBoxRef.current.width,
      frameHeight: stageBoxRef.current.height,
    });
    setMessage(t('sketchDraft'));
  }, [resetEditorView, t]);

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      setNotesReady(false);
      void loadNotes()
        .then(async (listed) => {
          if (cancelled) return;
          if (openNoteId) {
            const found = listed.find((note) => note.id === openNoteId);
            const body = found ? parseModelNote(found.body) : null;
            if (body && found) {
              setImageNatural({ width: 4, height: 3 });
              resetEditorView();
              setEditor({
                id: found.id,
                title: found.title,
                text: body.text,
                image: body.image,
                history: { strokes: body.strokes, undo: [], redo: [] },
                createdAt: body.createdAt,
                frameWidth: stageBoxRef.current.width,
                frameHeight: stageBoxRef.current.height,
              });
              return;
            }
          }
          await restoreDraft();
        })
        .finally(() => {
          if (!cancelled) setNotesReady(true);
        });
    });
    return () => {
      cancelled = true;
    };
  }, [loadNotes, openNoteId, resetEditorView, restoreDraft]);

  useEffect(() => {
    if (!MODEL_SKETCH_OFFLINE_ENABLED || connection !== 'online') return;
    void Promise.resolve().then(() => setSyncing(true));
    void syncNotesVault()
      .catch(() => undefined)
      .finally(() => {
        setSyncing(false);
        void loadNotes();
      });
  }, [connection, loadNotes]);

  useEffect(() => {
    if (Platform.OS !== 'web' || editor !== null) return;
    const node = stageRef.current as unknown as StageDomNode | null;
    if (!node) return;
    return bindStageControls(node, {
      getZoom: () => zoomRef.current,
      getPan: () => panRef.current,
      setZoom: (value) => {
        zoomRef.current = value;
        setZoom(value);
      },
      setPan: (value) => {
        panRef.current = value;
        setPan(value);
      },
      zoomMin: PLANT_ZOOM_MIN,
      zoomMax: PLANT_ZOOM_MAX,
    });
  }, [editor, loadError, notesReady, reloadKey]);

  async function persistDraftNow(next: EditorState) {
    if (!MODEL_SKETCH_OFFLINE_ENABLED) return;
    const vault = await getNotesVault();
    await vault.saveDraft(
      encodeModelNote({
        schema_version: 1,
        kind: 'model-sketch',
        modelId: plantCellModel.id,
        modelName: plantCellModel.name,
        title: next.title,
        text: next.text,
        image: next.image,
        strokes: next.history.strokes,
        createdAt: next.createdAt,
        updatedAt: Date.now(),
      }),
      'note',
    );
  }

  function persistDraft(next: EditorState) {
    if (!MODEL_SKETCH_OFFLINE_ENABLED) return;
    if (persistTimer.current) clearTimeout(persistTimer.current);
    persistTimer.current = setTimeout(() => {
      void persistDraftNow(next);
    }, 400);
  }

  useEffect(() => {
    persistDraftRef.current = persistDraft;
  });

  const editorRef = useRef(editor);
  const toolRef = useRef(tool);
  const colorRef = useRef(color);
  const widthRef = useRef(width);
  useEffect(() => {
    editorRef.current = editor;
    toolRef.current = tool;
    colorRef.current = color;
    widthRef.current = width;
  }, [color, editor, tool, width]);

  const [rotateHandlers, setRotateHandlers] = useState<ReturnType<typeof PanResponder.create>['panHandlers'] | null>(null);
  const [drawHandlers, setDrawHandlers] = useState<ReturnType<typeof PanResponder.create>['panHandlers'] | null>(null);
  useEffect(() => {
    setRotateHandlers(
      PanResponder.create({
        onStartShouldSetPanResponder: () => editorRef.current === null,
        onMoveShouldSetPanResponder: () => editorRef.current === null,
        onPanResponderTerminationRequest: () => false,
        onShouldBlockNativeResponder: () => true,
        onPanResponderGrant: (event) => {
          const pinchGesture = pinchGestureRef.current;
          pinchGesture.distance = pinchDistance(event.nativeEvent.touches);
          const mid = touchMidpoint(event.nativeEvent.touches);
          pinchGesture.midX = mid.x;
          pinchGesture.midY = mid.y;
          pinchGesture.panX = panRef.current.x;
          pinchGesture.panY = panRef.current.y;
          pinchGesture.lastDx = 0;
          pinchGesture.lastDy = 0;
        },
        onPanResponderMove: (event, gesture) => {
          const pinchGesture = pinchGestureRef.current;
          const touches = event.nativeEvent.touches;
          const native = event.nativeEvent as { buttons?: number; shiftKey?: boolean };
          if (touches.length >= 2) {
            const next = pinchDistance(touches);
            const mid = touchMidpoint(touches);
            if (pinchGesture.distance > 0 && next > 0) {
              const ratio = next / pinchGesture.distance;
              const zoomed = clampZoom(zoomRef.current * ratio, PLANT_ZOOM_MIN, PLANT_ZOOM_MAX);
              zoomRef.current = zoomed;
              setZoom(zoomed);
            }
            const nextPan = clampPan(
              pinchGesture.panX + (mid.x - pinchGesture.midX),
              pinchGesture.panY + (mid.y - pinchGesture.midY),
            );
            panRef.current = nextPan;
            setPan(nextPan);
            pinchGesture.distance = next;
            return;
          }
          const panMode = native.buttons === 2 || native.shiftKey === true;
          if (panMode) {
            const nextPan = clampPan(pinchGesture.panX + gesture.dx, pinchGesture.panY + gesture.dy);
            panRef.current = nextPan;
            setPan(nextPan);
            return;
          }
          const dx = gesture.dx - pinchGesture.lastDx;
          const dy = gesture.dy - pinchGesture.lastDy;
          pinchGesture.lastDx = gesture.dx;
          pinchGesture.lastDy = gesture.dy;
          setRotation((current) => [stepRotation(current[0], dy), stepRotation(current[1], dx), 0]);
        },
        onPanResponderRelease: () => {
          pinchGestureRef.current.distance = 0;
        },
      }).panHandlers,
    );
    setDrawHandlers(
      PanResponder.create({
        onStartShouldSetPanResponder: () => editorRef.current !== null,
        onMoveShouldSetPanResponder: () => editorRef.current !== null,
        onPanResponderTerminationRequest: () => false,
        onShouldBlockNativeResponder: () => true,
        onPanResponderGrant: (event) => {
          const pinchGesture = pinchGestureRef.current;
          const native = event.nativeEvent as unknown as {
            touches?: ReadonlyArray<{ pageX: number; pageY: number }>;
            shiftKey?: boolean;
            pageX?: number;
            pageY?: number;
          };
          const touches = native.touches ?? [];
          pinchGesture.distance = pinchDistance(touches);
          const mid = touchMidpoint(touches);
          pinchGesture.midX = mid.x;
          pinchGesture.midY = mid.y;
          pinchGesture.panX = editorPanRef.current.x;
          pinchGesture.panY = editorPanRef.current.y;
          if (touches.length >= 2) {
            editorPanModeRef.current = false;
            strokeGestureRef.current.points = [];
            return;
          }
          if (native.shiftKey === true) {
            editorPanModeRef.current = true;
            editorPanStartRef.current = {
              x: native.pageX ?? 0,
              y: native.pageY ?? 0,
              panX: editorPanRef.current.x,
              panY: editorPanRef.current.y,
            };
            strokeGestureRef.current.points = [];
            return;
          }
          editorPanModeRef.current = false;
          const point = sketchPointFromEvent(
            event.nativeEvent,
            drawSurfaceRef.current as unknown as SketchSurfaceBox | null,
            surfaceSizeRef.current,
            { width: 1, height: 1 },
            editorZoomRef.current,
            editorPanRef.current,
          );
          strokeGestureRef.current.points = [point];
        },
        onPanResponderMove: (event) => {
          const native = event.nativeEvent as unknown as {
            touches?: ReadonlyArray<{ pageX: number; pageY: number }>;
            shiftKey?: boolean;
            pageX?: number;
            pageY?: number;
          };
          const touches = native.touches ?? [];
          if (touches.length >= 2) {
            editorPanModeRef.current = false;
            strokeGestureRef.current.points = [];
            const pinchGesture = pinchGestureRef.current;
            const next = pinchDistance(touches);
            const mid = touchMidpoint(touches);
            if (pinchGesture.distance > 0 && next > 0) {
              const zoomed = clampZoom(editorZoomRef.current * (next / pinchGesture.distance), EDITOR_ZOOM_MIN, EDITOR_ZOOM_MAX);
              editorZoomRef.current = zoomed;
              setEditorZoom(zoomed);
            }
            const nextPan = clampEditorPan(
              pinchGesture.panX + (mid.x - pinchGesture.midX),
              pinchGesture.panY + (mid.y - pinchGesture.midY),
              surfaceSizeRef.current,
              editorZoomRef.current,
            );
            editorPanRef.current = nextPan;
            setEditorPan(nextPan);
            pinchGesture.distance = next;
            return;
          }
          if (editorPanModeRef.current || native.shiftKey === true) {
            editorPanModeRef.current = true;
            strokeGestureRef.current.points = [];
            const start = editorPanStartRef.current;
            const nextPan = clampEditorPan(
              start.panX + ((native.pageX ?? start.x) - start.x),
              start.panY + ((native.pageY ?? start.y) - start.y),
              surfaceSizeRef.current,
              editorZoomRef.current,
            );
            editorPanRef.current = nextPan;
            setEditorPan(nextPan);
            return;
          }
          if (strokeGestureRef.current.points.length === 0) return;
          const point = sketchPointFromEvent(
            event.nativeEvent,
            drawSurfaceRef.current as unknown as SketchSurfaceBox | null,
            surfaceSizeRef.current,
            { width: 1, height: 1 },
            editorZoomRef.current,
            editorPanRef.current,
          );
          strokeGestureRef.current.points = [...strokeGestureRef.current.points, point];
        },
        onPanResponderRelease: () => {
          pinchGestureRef.current.distance = 0;
          editorPanModeRef.current = false;
          const points = strokeGestureRef.current.points;
          strokeGestureRef.current.points = [];
          if (points.length === 0) return;
          const strokeWidth = Math.min(32, Math.max(1, widthRef.current));
          setEditor((current) => {
            if (!current) return current;
            const next = {
              ...current,
              history: pushStroke(current.history, {
                tool: toolRef.current,
                color: colorRef.current,
                width: strokeWidth,
                points,
              }),
            };
            persistDraftRef.current(next);
            return next;
          });
        },
      }).panHandlers,
    );
  }, []);

  async function takeNote() {
    if (heldDraft) {
      setImageNatural({ width: 4, height: 3 });
      resetEditorView();
      setEditor(heldDraft);
      setConfirmDelete(false);
      setStageReady(false);
      captureRef.current = null;
      recordDevStep('editor_open');
      return;
    }
    recordDevStep('capture_start');
    const capture = captureRef.current;
    if (!stageReady || !capture) {
      recordDevError('capture_start', new Error('Tuval hazır değil'));
      setMessage(t('sketchCaptureFailed'));
      return;
    }
    setCapturing(true);
    setMessage(null);
    try {
      const image = await new Promise<string>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(t('sketchCaptureFailed'))), 8000);
        capture().then(
          (value) => {
            clearTimeout(timer);
            resolve(value);
          },
          (error: unknown) => {
            clearTimeout(timer);
            reject(error);
          },
        );
      });
      if (!image.startsWith('data:image/')) {
        throw new Error('Görüntü boş');
      }
      recordDevStep('capture_done');
      const next: EditorState = {
        id: null,
        title: '',
        text: '',
        image,
        history: emptySketchHistory(),
        createdAt: Date.now(),
        frameWidth: stageBoxRef.current.width,
        frameHeight: stageBoxRef.current.height,
      };
      setImageNatural({ width: 4, height: 3 });
      resetEditorView();
      setEditor(next);
      setConfirmDelete(false);
      setStageReady(false);
      captureRef.current = null;
      recordDevStep('editor_open');
      persistDraft(next);
      if (MODEL_SKETCH_OFFLINE_ENABLED) setMessage(t('sketchDraft'));
    } catch (error) {
      recordDevError('capture_start', error);
      setMessage(t('sketchCaptureFailed'));
    } finally {
      setCapturing(false);
    }
  }

  async function saveNote() {
    if (!editor) return;
    if (persistTimer.current) clearTimeout(persistTimer.current);
    const vault = await getNotesVault();
    const listed = await vault.list();
    const now = Date.now();
    const note: ModelNote = {
      schema_version: 1,
      kind: 'model-sketch',
      modelId: plantCellModel.id,
      modelName: plantCellModel.name,
      title: editor.title.trim() || t('untitledNote'),
      text: editor.text,
      image: editor.image,
      strokes: editor.history.strokes,
      createdAt: editor.createdAt,
      updatedAt: now,
    };
    const prepared = prepareModelNoteSave({
      existingCount: countModelNotes(listed, plantCellModel.id),
      isNew: editor.id === null,
      note,
      licenseId: plantCellModel.licenseId,
      sourceUrl: plantCellModel.sourceUrl,
      byteLength: plantCellModel.byteLength,
    });
    if (!prepared.ok) {
      setMessage(prepared.reason === 'limit' ? t('sketchLimit') : t('sketchTooLarge'));
      return;
    }
    await vault.upsert({
      id: editor.id ?? undefined,
      title: prepared.note.title,
      body: encodeModelNote(prepared.note),
      tags: ['modelSketch', 'encrypted'],
    });
    if (MODEL_SKETCH_OFFLINE_ENABLED && connection === 'online') {
      try {
        await syncNotesVault();
      } catch (error) {
        recordDevError('notes_sync', error);
        await vault.saveDraft(encodeModelNote(prepared.note), 'note');
      }
    }
    if (MODEL_SKETCH_OFFLINE_ENABLED) await vault.clearDrafts();
    setEditor(null);
    setHeldDraft(null);
    setConfirmDelete(false);
    setStageReady(false);
    captureRef.current = null;
    openPlantCell(null);
    setMessage(t('sketchSaved'));
    await loadNotes();
  }

  async function deleteNote() {
    if (!editor?.id) return;
    const vault = await getNotesVault();
    await vault.remove(editor.id);
    if (MODEL_SKETCH_OFFLINE_ENABLED) await vault.clearDrafts();
    setEditor(null);
    setHeldDraft(null);
    setConfirmDelete(false);
    setStageReady(false);
    captureRef.current = null;
    openPlantCell(null);
    setMessage(t('sketchDeleted'));
    await loadNotes();
  }

  async function saveImage() {
    if (!editor?.image) return;
    setMessage(t('sketchSaveWarning'));
    const imageSize = imageSizeRef.current;
    const frameWidth = Math.max(1, editor.frameWidth);
    const composed = await composeSketchImage(
      editor.image,
      densifyStrokes(editor.history.strokes).map((stroke) => ({
        ...stroke,
        width: Math.max(1, stroke.width * (imageSize.width / frameWidth)),
        points: stroke.points.map((point) => ({
          x: point.x * imageSize.width,
          y: point.y * imageSize.height,
        })),
      })),
      imageSize,
      tokens.bg,
    );
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const link = document.createElement('a');
      link.href = composed;
      link.download = 'bitki-hucresi-not.jpg';
      link.click();
      return;
    }
    await Share.share({ message: editor.title || t('plantCellTitle'), url: composed });
  }

  const handleStageReady = useCallback((capture: () => Promise<string>) => {
    captureRef.current = capture;
    setStageReady(true);
  }, []);
  const handleStageError = useCallback(() => {
    captureRef.current = null;
    setStageReady(false);
    setLoadError(true);
  }, []);
  const handleOpenNote = useCallback((note: ListedNote) => {
    setConfirmDelete(false);
    setHeldDraft(null);
    setStageReady(false);
    captureRef.current = null;
    setImageNatural({ width: 4, height: 3 });
    resetEditorView();
    setEditor({
      id: note.vaultId,
      title: note.title,
      text: note.text,
      image: note.image,
      history: { strokes: note.strokes, undo: [], redo: [] },
      createdAt: note.createdAt,
      frameWidth: stageBoxRef.current.width,
      frameHeight: stageBoxRef.current.height,
    });
  }, [resetEditorView]);
  const strokeKey = editor ? editor.history.strokes : null;
  const densified = useMemo(
    () =>
      strokeKey
        ? strokeKey.map((stroke) => ({
            ...stroke,
            points: densify(stroke.points),
          }))
        : [],
    [strokeKey],
  );

  const closeEditor = useCallback(() => {
    const current = editorRef.current;
    if (current) {
      if (persistTimer.current) clearTimeout(persistTimer.current);
      persistDraftRef.current(current);
      void persistDraftNow(current);
      if (current.id === null) setHeldDraft(current);
    }
    setEditor(null);
    setConfirmDelete(false);
    setStageReady(false);
    captureRef.current = null;
  }, []);

  useDetailBack(editor !== null || infoOpen || confirmDelete, () => {
    if (confirmDelete) {
      setConfirmDelete(false);
      return;
    }
    if (infoOpen) {
      setInfoOpen(false);
      return;
    }
    closeEditor();
  });

  const editorOpen = editor !== null;
  useEffect(() => {
    if (!editorOpen) return;
    editorScrollRef.current?.scrollTo({ y: 0, animated: false });
    const node = drawSurfaceRef.current as unknown as StageDomNode | null;
    const unlock = lockSketchSurface(node);
    const unbindPan =
      Platform.OS === 'web' && node
        ? bindEditorPanControls(node, {
            getPan: () => editorPanRef.current,
            setPan: (value) => {
              editorPanRef.current = value;
              setEditorPan(value);
            },
            getViewSize: () => surfaceSizeRef.current,
            getZoom: () => editorZoomRef.current,
          })
        : () => undefined;
    return () => {
      unlock();
      unbindPan();
    };
  }, [editorOpen]);

  const stageBox = useMemo(
    () =>
      fitStageBox(
        Math.max(1, (stageAvailWidth || windowWidth) - spacing.md * 2),
        Math.max(180, windowHeight * (windowWidth > windowHeight ? 0.52 : 0.46)),
      ),
    [stageAvailWidth, windowHeight, windowWidth],
  );
  const sketchSurface = useMemo(
    () =>
      fitSketchSurface(
        editor?.frameWidth || imageNatural.width,
        editor?.frameHeight || imageNatural.height,
        Math.max(1, (editorWidth || windowWidth) - spacing.md * 2),
      ),
    [editor?.frameHeight, editor?.frameWidth, editorWidth, imageNatural.height, imageNatural.width, windowWidth],
  );
  useEffect(() => {
    stageBoxRef.current = stageBox;
  }, [stageBox]);
  useEffect(() => {
    surfaceSizeRef.current = sketchSurface;
    imageSizeRef.current = imageNatural;
  }, [imageNatural, sketchSurface]);
  useEffect(() => {
    editorZoomRef.current = editorZoom;
    editorPanRef.current = editorPan;
  }, [editorPan, editorZoom]);
  useEffect(() => {
    if (Platform.OS !== 'web' || !editorOpen) return;
    const node = drawSurfaceRef.current as unknown as StageDomNode | null;
    if (!node?.addEventListener || !node.removeEventListener) return;
    const onWheel = (event: { deltaY?: number; preventDefault: () => void }) => {
      event.preventDefault();
      const delta = (event.deltaY ?? 0) > 0 ? -0.1 : 0.1;
      const next = clampZoom(editorZoomRef.current + delta, EDITOR_ZOOM_MIN, EDITOR_ZOOM_MAX);
      editorZoomRef.current = next;
      setEditorZoom(next);
      const nextPan = clampEditorPan(editorPanRef.current.x, editorPanRef.current.y, surfaceSizeRef.current, next);
      editorPanRef.current = nextPan;
      setEditorPan(nextPan);
    };
    node.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      node.removeEventListener?.('wheel', onWheel);
    };
  }, [editorOpen]);

  if (!opened.open) {
    return (
      <View style={{ flex: 1, padding: spacing.lg, gap: spacing.md, backgroundColor: tokens.bg }}>
        <AppText tokens={tokens}>{t('plantCellLicenseBlocked')}</AppText>
        <SceneAttributionText tokens={tokens} text={t('plantCellAttribution')} />
      </View>
    );
  }

  if (editor) {
    return (
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        onLayout={(event) => setEditorWidth(event.nativeEvent.layout.width)}
        style={[
          {
            flex: 1,
            width: '100%',
            maxWidth: '100%',
            backgroundColor: tokens.bg,
          },
          webSketchLockStyle(),
        ]}
      >
        <ScrollView
          ref={editorScrollRef}
          keyboardShouldPersistTaps="handled"
          style={{ flex: 1, width: '100%' }}
          contentContainerStyle={{
            padding: spacing.md,
            gap: spacing.sm,
            paddingBottom: 96,
            width: '100%',
            maxWidth: '100%',
          }}
        >
          <AppText tokens={tokens} size="lg" weight="bold" accessibilityRole="header">
            {locale === 'en' ? plantCellModel.name : plantCellModel.nameTr}
          </AppText>
          {message ? (
            <AppText tokens={tokens} accessibilityLiveRegion="polite">
              {message}
            </AppText>
          ) : null}
          <View
            ref={drawSurfaceRef}
            {...(drawHandlers ?? {})}
            accessible
            accessibilityRole="image"
            accessibilityLabel="bitki-hucresi-cizim"
            testID="bitki-hucresi-cizim"
            style={[
              {
                width: sketchSurface.width,
                height: sketchSurface.height,
                maxWidth: '100%',
                overflow: 'hidden',
                alignSelf: 'center',
                backgroundColor: tokens.surface,
              },
              webSketchLockStyle(),
            ]}
          >
            <View
              pointerEvents="none"
              style={{
                width: sketchSurface.width,
                height: sketchSurface.height,
                transform: [{ translateX: editorPan.x }, { translateY: editorPan.y }, { scale: editorZoom }],
              }}
            >
              {editor.image ? (
                <Image
                  accessibilityLabel={t('plantCellTitle')}
                  source={{ uri: editor.image }}
                  resizeMode="stretch"
                  onLoad={(event) => {
                    const native = event.nativeEvent as {
                      source?: { width?: number; height?: number };
                      target?: { naturalWidth?: number; naturalHeight?: number };
                    };
                    const width = native.source?.width ?? native.target?.naturalWidth;
                    const height = native.source?.height ?? native.target?.naturalHeight;
                    if (width && height) {
                      setImageNatural({ width, height });
                    }
                  }}
                  style={{ width: sketchSurface.width, height: sketchSurface.height }}
                />
              ) : null}
              <View
                pointerEvents="none"
                style={{ position: 'absolute', top: 0, left: 0, width: sketchSurface.width, height: sketchSurface.height }}
              >
                {densified.flatMap((stroke, strokeIndex) =>
                  stroke.points.map((point, pointIndex) => {
                    const dot = Math.max(1, stroke.width);
                    return (
                      <View
                        key={`${strokeIndex}-${pointIndex}`}
                        style={{
                          position: 'absolute',
                          left: point.x * sketchSurface.width,
                          top: point.y * sketchSurface.height,
                          width: dot,
                          height: dot,
                          borderRadius: dot,
                          backgroundColor: stroke.tool === 'eraser' ? tokens.surface : stroke.color,
                        }}
                      />
                    );
                  }),
                )}
              </View>
            </View>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, width: '100%' }}>
            <AppButton
              tokens={tokens}
              variant="secondary"
              label={t('sketchZoomIn')}
              onPress={() => {
                const next = clampZoom(editorZoom + 0.2, EDITOR_ZOOM_MIN, EDITOR_ZOOM_MAX);
                setEditorZoom(next);
                setEditorPan((current) => clampEditorPan(current.x, current.y, sketchSurface, next));
              }}
            />
            <AppButton
              tokens={tokens}
              variant="secondary"
              label={t('sketchZoomOut')}
              onPress={() => {
                const next = clampZoom(editorZoom - 0.2, EDITOR_ZOOM_MIN, EDITOR_ZOOM_MAX);
                setEditorZoom(next);
                setEditorPan((current) => clampEditorPan(current.x, current.y, sketchSurface, next));
              }}
            />
            <AppButton
              tokens={tokens}
              variant="secondary"
              label={t('sketchZoomFit')}
              onPress={() => {
                setEditorZoom(1);
                setEditorPan({ x: 0, y: 0 });
              }}
            />
            <AppButton tokens={tokens} label={t('sketchPen')} onPress={() => setTool('pen')} />
            <AppButton tokens={tokens} variant="secondary" label={t('sketchEraser')} onPress={() => setTool('eraser')} />
            <AppButton
              tokens={tokens}
              variant="secondary"
              label={t('sketchColorInk')}
              onPress={() => setColor(tokens.text)}
            />
            <AppButton
              tokens={tokens}
              variant="secondary"
              label={t('sketchColorAccent')}
              onPress={() => setColor(tokens.accentFill)}
            />
            <AppButton
              tokens={tokens}
              variant="secondary"
              label={t('sketchColorDanger')}
              onPress={() => setColor(tokens.dangerFill)}
            />
            <AppButton
              tokens={tokens}
              variant="secondary"
              label={`${t('sketchWidth')} ${width}`}
              onPress={() => setWidth((value) => (value >= 8 ? 2 : value + 2))}
            />
            <AppButton
              tokens={tokens}
              variant="secondary"
              label={t('sketchUndo')}
              onPress={() =>
                setEditor((current) => {
                  if (!current) return current;
                  const next = { ...current, history: undoSketch(current.history) };
                  persistDraft(next);
                  return next;
                })
              }
            />
            <AppButton
              tokens={tokens}
              variant="secondary"
              label={t('sketchRedo')}
              onPress={() =>
                setEditor((current) => {
                  if (!current) return current;
                  const next = { ...current, history: redoSketch(current.history) };
                  persistDraft(next);
                  return next;
                })
              }
            />
            <AppButton
              tokens={tokens}
              variant="secondary"
              label={t('sketchClear')}
              onPress={() =>
                setEditor((current) => {
                  if (!current) return current;
                  const next = { ...current, history: clearSketch(current.history) };
                  persistDraft(next);
                  return next;
                })
              }
            />
          </View>
          <TextInput
            accessibilityLabel={t('sketchTitle')}
            value={editor.title}
            onChangeText={(title) => {
              setEditor((current) => {
                if (!current) return current;
                const next = { ...current, title };
                persistDraft(next);
                return next;
              });
            }}
            placeholder={t('sketchTitle')}
            placeholderTextColor={tokens.muted}
            style={{
              minHeight: touchTarget,
              width: '100%',
              maxWidth: '100%',
              borderWidth: 1,
              borderColor: tokens.border,
              borderRadius: radius.md,
              color: tokens.text,
              paddingHorizontal: spacing.md,
              ...inputTextStyle,
            }}
          />
          <TextInput
            accessibilityLabel={t('sketchText')}
            value={editor.text}
            onChangeText={(text) => {
              setEditor((current) => {
                if (!current) return current;
                const next = { ...current, text };
                persistDraft(next);
                return next;
              });
            }}
            placeholder={t('sketchText')}
            placeholderTextColor={tokens.muted}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
            style={{
              minHeight: noteFieldMinHeight,
              width: '100%',
              maxWidth: '100%',
              borderWidth: 1,
              borderColor: tokens.border,
              borderRadius: radius.md,
              color: tokens.text,
              paddingHorizontal: spacing.md,
              paddingVertical: spacing.sm,
              ...inputTextStyle,
            }}
          />
          <AppButton
            tokens={tokens}
            label={t('sketchSave')}
            onPress={() => void saveNote()}
            style={{ width: '100%', maxWidth: '100%' }}
          />
          <AppButton
            tokens={tokens}
            variant="secondary"
            label={t('sketchSaveImage')}
            onPress={() => void saveImage()}
            style={{ width: '100%', maxWidth: '100%' }}
          />
          {editor.id ? (
            confirmDelete ? (
              <View style={{ gap: spacing.sm, width: '100%' }}>
                <AppText tokens={tokens}>{t('sketchConfirmDelete')}</AppText>
                <AppButton tokens={tokens} variant="danger" label={t('sketchDelete')} onPress={() => void deleteNote()} />
                <AppButton
                  tokens={tokens}
                  variant="secondary"
                  label={t('cancel')}
                  onPress={() => setConfirmDelete(false)}
                />
              </View>
            ) : (
              <AppButton
                tokens={tokens}
                variant="danger"
                label={t('sketchDelete')}
                onPress={() => setConfirmDelete(true)}
              />
            )
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: tokens.bg }}>
      <ScrollView
        ref={scrollRef}
        onLayout={(event) => setStageAvailWidth(event.nativeEvent.layout.width)}
        contentContainerStyle={{ padding: spacing.md, gap: spacing.sm, paddingBottom: 96 }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <View style={{ flex: 1 }}>
            <AppText tokens={tokens} size="lg" weight="bold" accessibilityRole="header">
              {locale === 'en' ? plantCellModel.name : plantCellModel.nameTr}
            </AppText>
          </View>
          <SceneInfoButton tokens={tokens} onPress={() => setInfoOpen(true)} />
        </View>
        {MODEL_SKETCH_OFFLINE_ENABLED && connection === 'offline' ? (
          <AppText tokens={tokens} tone="muted">
            {t('sketchDraft')}
          </AppText>
        ) : null}
        {MODEL_SKETCH_OFFLINE_ENABLED && syncing ? <AppText tokens={tokens}>{t('sketchSyncing')}</AppText> : null}
        {message ? (
          <AppText tokens={tokens} accessibilityLiveRegion="polite">
            {message}
          </AppText>
        ) : null}

        {!notesReady ? <AppText tokens={tokens}>{t('loading')}</AppText> : null}

        {notesReady ? (
          <View style={{ gap: spacing.sm }}>
            <View
              key={reloadKey}
              ref={stageRef}
              {...(rotateHandlers ?? {})}
              onStartShouldSetResponder={() => true}
              accessible
              accessibilityRole="adjustable"
              accessibilityLabel={`bitki-hucresi-sahne zoom ${zoom.toFixed(2)} donus ${rotation[0].toFixed(2)} ${rotation[1].toFixed(2)}`}
              style={{
                width: stageBox.width,
                height: stageBox.height,
                alignSelf: 'center',
                borderRadius: radius.lg,
                overflow: 'hidden',
              }}
            >
              {loadError ? (
                <View style={{ flex: 1, justifyContent: 'center', padding: spacing.md, gap: spacing.sm }}>
                  <AppText tokens={tokens}>{t('plantCellLoadError')}</AppText>
                  <AppButton
                    tokens={tokens}
                    label={t('plantCellRetry')}
                    onPress={() => {
                      setLoadError(false);
                      setStageReady(false);
                      captureRef.current = null;
                      setReloadKey((value) => value + 1);
                    }}
                  />
                </View>
              ) : (
                <PlantCellStage
                  tokens={tokens}
                  rotation={rotation}
                  zoom={zoom}
                  pan={pan}
                  onReady={handleStageReady}
                  onError={handleStageError}
                />
              )}
            </View>
            <AppButton
              tokens={tokens}
              variant="secondary"
              label={t('plantCellReset')}
              onPress={() => {
                setRotation([0, 0, 0]);
                setZoom(1);
                setPan({ x: 0, y: 0 });
                zoomRef.current = 1;
                panRef.current = { x: 0, y: 0 };
              }}
            />
            <AppButton
              tokens={tokens}
              label={t('plantCellTakeNote')}
              disabled={!stageReady && !heldDraft}
              loading={capturing}
              onPress={() => void takeNote()}
            />
          </View>
        ) : null}

        <PlantCellNotesList
          tokens={tokens}
          notes={notes}
          locale={locale}
          fontScale={fontScale}
          onOpen={handleOpenNote}
        />
      </ScrollView>
      <SceneInfoPanel
        tokens={tokens}
        visible={infoOpen}
        explanations={[t('plantCellHint'), t('educationWarning')]}
        sources={[
          { text: t('plantCellAttribution'), lockTranslate: true },
          { text: `${t('plantCellSource')} · ${t('plantCellLicense')}` },
        ]}
        onClose={() => setInfoOpen(false)}
      />
    </View>
  );
}
