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
  type ThemeTokens,
} from '@medsight/shared';
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import {
  Image,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  Share,
  TextInput,
  View,
} from 'react-native';

import { AppButton } from '@/components/ui/app-button';
import { AppText } from '@/components/ui/app-text';
import { useCopy } from '@/i18n/use-copy';
import { PlantCellStage } from '@/screens/plant-cell-stage';
import { recordDevError, recordDevStep } from '@/state/dev-error';
import { useAppStore } from '@/state/app-store';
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
};

function pinchDistance(touches: ReadonlyArray<{ pageX: number; pageY: number }>): number {
  const first = touches[0];
  const second = touches[1];
  if (!first || !second) return 0;
  return Math.hypot(first.pageX - second.pageX, first.pageY - second.pageY);
}

function AttributionText({ tokens, text }: { tokens: ThemeTokens; text: string }) {
  const ref = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const node = ref.current as unknown as { setAttribute?: (name: string, value: string) => void } | null;
    node?.setAttribute?.('translate', 'no');
    node?.setAttribute?.('class', 'notranslate');
  }, []);
  return (
    <View ref={ref}>
      <AppText tokens={tokens}>{text}</AppText>
    </View>
  );
}

function densify(points: Array<{ x: number; y: number }>): Array<{ x: number; y: number }> {
  const dense: Array<{ x: number; y: number }> = [];
  for (let index = 0; index < points.length; index += 1) {
    const current = points[index];
    if (!current) continue;
    dense.push(current);
    const next = points[index + 1];
    if (!next) continue;
    const steps = Math.max(1, Math.ceil(Math.hypot(next.x - current.x, next.y - current.y) / 3));
    for (let step = 1; step < steps; step += 1) {
      dense.push({
        x: current.x + ((next.x - current.x) * step) / steps,
        y: current.y + ((next.y - current.y) * step) / steps,
      });
    }
  }
  return dense;
}

export function PlantCellScreen({ tokens }: { tokens: ThemeTokens }) {
  const { t, locale } = useCopy();
  const connection = useAppStore((state) => state.connection);
  const fontScale = useAppStore((state) => state.fontScale);
  const openNoteId = useAppStore((state) => state.plantCellNoteId);
  const openPlantCell = useAppStore((state) => state.openPlantCell);
  const setRoute = useAppStore((state) => state.setRoute);
  const inputTextStyle = {
    fontSize: typography.size.md * fontScale,
    lineHeight: typography.lineHeight.md * fontScale,
    fontFamily: 'IBMPlexSans-Regular',
  };
  const [rotation, setRotation] = useState<[number, number, number]>([0, 0, 0]);
  const [zoom, setZoom] = useState(1);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [notes, setNotes] = useState<ListedNote[]>([]);
  const [query, setQuery] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [notesReady, setNotesReady] = useState(false);
  const [tool, setTool] = useState<'pen' | 'eraser'>('pen');
  const [color, setColor] = useState<string>(tokens.text);
  const [width, setWidth] = useState(3);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const captureRef = useRef<(() => Promise<string>) | null>(null);
  const [stageReady, setStageReady] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const strokeGesture = useMemo(() => ({ points: [] as Array<{ x: number; y: number }> }), []);
  const pinchGesture = useMemo(() => ({ distance: 0 }), []);
  const stageRef = useRef<ComponentRef<typeof View>>(null);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const opened = canOpenLicensedModel(plantCellModel);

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
    setEditor({
      id: null,
      title: body.title,
      text: body.text,
      image: body.image,
      history: { strokes: body.strokes, undo: [], redo: [] },
      createdAt: body.createdAt,
    });
    setMessage(t('sketchDraft'));
  }, [t]);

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
              setEditor({
                id: found.id,
                title: found.title,
                text: body.text,
                image: body.image,
                history: { strokes: body.strokes, undo: [], redo: [] },
                createdAt: body.createdAt,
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
  }, [loadNotes, openNoteId, restoreDraft]);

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
    const node = stageRef.current as unknown as {
      addEventListener?: (
        type: string,
        listener: (event: { deltaY: number; preventDefault: () => void }) => void,
        options?: { passive: boolean },
      ) => void;
      removeEventListener?: (
        type: string,
        listener: (event: { deltaY: number; preventDefault: () => void }) => void,
      ) => void;
    } | null;
    if (!node?.addEventListener || !node.removeEventListener) return;
    const onWheel = (event: { deltaY: number; preventDefault: () => void }) => {
      event.preventDefault();
      setZoom((value) => Math.min(3, Math.max(0.4, value + (event.deltaY > 0 ? -0.1 : 0.1))));
    };
    node.addEventListener('wheel', onWheel, { passive: false });
    return () => node.removeEventListener?.('wheel', onWheel);
  }, [editor, loadError, notesReady, reloadKey]);

  const rotateResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => editor === null,
        onMoveShouldSetPanResponder: () => editor === null,
        onPanResponderTerminationRequest: () => false,
        onShouldBlockNativeResponder: () => true,
        onPanResponderGrant: (event) => {
          pinchGesture.distance = pinchDistance(event.nativeEvent.touches);
        },
        onPanResponderMove: (event, gesture) => {
          const touches = event.nativeEvent.touches;
          if (touches.length >= 2) {
            const next = pinchDistance(touches);
            if (pinchGesture.distance > 0 && next > 0) {
              const ratio = next / pinchGesture.distance;
              setZoom((value) => Math.min(3, Math.max(0.4, Number((value * ratio).toFixed(2)))));
            }
            pinchGesture.distance = next;
            return;
          }
          setRotation((current) => [current[0] + gesture.dy * 0.01, current[1] + gesture.dx * 0.01, 0]);
        },
        onPanResponderRelease: () => {
          pinchGesture.distance = 0;
        },
      }),
    [editor, pinchGesture],
  );

  const drawResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => editor !== null,
        onMoveShouldSetPanResponder: () => editor !== null,
        onPanResponderTerminationRequest: () => false,
        onShouldBlockNativeResponder: () => true,
        onPanResponderGrant: (event) => {
          strokeGesture.points = [{ x: event.nativeEvent.locationX, y: event.nativeEvent.locationY }];
        },
        onPanResponderMove: (event) => {
          strokeGesture.points = [
            ...strokeGesture.points,
            { x: event.nativeEvent.locationX, y: event.nativeEvent.locationY },
          ];
        },
        onPanResponderRelease: () => {
          const points = strokeGesture.points;
          strokeGesture.points = [];
          setEditor((current) => {
            if (!current) return current;
            const next = {
              ...current,
              history: pushStroke(current.history, { tool, color, width, points }),
            };
            void persistDraft(next);
            return next;
          });
        },
      }),
    [color, editor, strokeGesture, tool, width],
  );

  async function persistDraft(next: EditorState) {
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

  async function takeNote() {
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
      };
      setEditor(next);
      setConfirmDelete(false);
      recordDevStep('editor_open');
      await persistDraft(next);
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
    setConfirmDelete(false);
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
    setConfirmDelete(false);
    openPlantCell(null);
    setMessage(t('sketchDeleted'));
    await loadNotes();
  }

  async function saveImage() {
    if (!editor?.image) return;
    setMessage(t('sketchSaveWarning'));
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const link = document.createElement('a');
      link.href = editor.image;
      link.download = 'bitki-hucresi-not.jpg';
      link.click();
      return;
    }
    await Share.share({ message: editor.title || t('plantCellTitle'), url: editor.image });
  }

  const visibleNotes = searchModelNotes(notes, query);

  if (!opened.open) {
    return (
      <View style={{ flex: 1, padding: spacing.lg, gap: spacing.md, backgroundColor: tokens.bg }}>
        <AppText tokens={tokens}>{t('plantCellLicenseBlocked')}</AppText>
        <AttributionText tokens={tokens} text={t('plantCellAttribution')} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: tokens.bg }}>
      <ScrollView
        ref={scrollRef}
        scrollEnabled={editor === null}
        onContentSizeChange={() => {
          if (editor) scrollRef.current?.scrollTo({ y: 0, animated: false });
        }}
        contentContainerStyle={{ padding: spacing.md, gap: spacing.sm, paddingBottom: 96 }}
      >
        <AppText tokens={tokens} size="lg" weight="bold" accessibilityRole="header">
          {locale === 'en' ? plantCellModel.name : plantCellModel.nameTr}
        </AppText>
        <AppText tokens={tokens}>{t('educationWarning')}</AppText>
        <AttributionText tokens={tokens} text={t('plantCellAttribution')} />
        <AppText tokens={tokens} tone="muted">
          {t('plantCellSource')} · {t('plantCellLicense')}
        </AppText>
        <AppText tokens={tokens} tone="muted">
          {t('plantCellHint')}
        </AppText>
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

        {notesReady && editor === null ? (
          <View style={{ gap: spacing.sm }}>
            <View
              key={reloadKey}
              ref={stageRef}
              {...rotateResponder.panHandlers}
              onStartShouldSetResponder={() => true}
              accessible
              accessibilityRole="adjustable"
              accessibilityLabel={`bitki-hucresi-sahne zoom ${zoom.toFixed(2)} donus ${rotation[0].toFixed(2)} ${rotation[1].toFixed(2)}`}
              style={{ height: 320, borderRadius: radius.lg, overflow: 'hidden' }}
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
                  onReady={(capture) => {
                    captureRef.current = capture;
                    setStageReady(true);
                  }}
                  onError={() => {
                    captureRef.current = null;
                    setStageReady(false);
                    setLoadError(true);
                  }}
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
              }}
            />
            <AppButton
              tokens={tokens}
              label={t('plantCellTakeNote')}
              disabled={!stageReady}
              loading={capturing}
              onPress={() => void takeNote()}
            />
          </View>
        ) : null}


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
              onPress={() => {
                setConfirmDelete(false);
                setEditor({
                  id: note.vaultId,
                  title: note.title,
                  text: note.text,
                  image: note.image,
                  history: { strokes: note.strokes, undo: [], redo: [] },
                  createdAt: note.createdAt,
                });
              }}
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
        <AppButton tokens={tokens} variant="ghost" label={t('back')} onPress={() => setRoute('lesson3d')} />
      </ScrollView>
      {editor ? (
        <View
          accessibilityViewIsModal
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: tokens.bg }}
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ padding: spacing.md, gap: spacing.sm, paddingBottom: 96 }}
          >
            <View style={{ gap: spacing.sm }}>
            <AppText tokens={tokens} size="lg" weight="bold" accessibilityRole="header">
              {locale === 'en' ? plantCellModel.name : plantCellModel.nameTr}
            </AppText>
            {message ? (
              <AppText tokens={tokens} accessibilityLiveRegion="polite">
                {message}
              </AppText>
            ) : null}
            <View style={{ height: 280 }}>
              {editor.image ? (
                <Image
                  accessibilityLabel={t('plantCellTitle')}
                  source={{ uri: editor.image }}
                  style={{ width: '100%', height: 280, backgroundColor: tokens.surface }}
                />
              ) : (
                <View style={{ height: 280, backgroundColor: tokens.surface }} />
              )}
              <View
                {...drawResponder.panHandlers}
                accessible
                accessibilityRole="image"
                accessibilityLabel={t('sketchPen')}
                style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 280 }}
              >
                {editor.history.strokes.flatMap((stroke, strokeIndex) =>
                  densify(stroke.points).map((point, pointIndex) => (
                    <View
                      key={`${strokeIndex}-${pointIndex}`}
                      style={{
                        position: 'absolute',
                        left: point.x,
                        top: point.y,
                        width: stroke.width,
                        height: stroke.width,
                        borderRadius: stroke.width,
                        backgroundColor: stroke.tool === 'eraser' ? tokens.surface : stroke.color,
                      }}
                    />
                  )),
                )}
              </View>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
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
                    void persistDraft(next);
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
                    void persistDraft(next);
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
                    void persistDraft(next);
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
                  void persistDraft(next);
                  return next;
                });
              }}
              placeholder={t('sketchTitle')}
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
            <TextInput
              accessibilityLabel={t('sketchText')}
              value={editor.text}
              onChangeText={(text) => {
                setEditor((current) => {
                  if (!current) return current;
                  const next = { ...current, text };
                  void persistDraft(next);
                  return next;
                });
              }}
              placeholder={t('sketchText')}
              placeholderTextColor={tokens.muted}
              multiline
              style={{
                minHeight: 88,
                borderWidth: 1,
                borderColor: tokens.border,
                borderRadius: radius.md,
                color: tokens.text,
                paddingHorizontal: spacing.md,
                ...inputTextStyle,
              }}
            />
            <AppButton tokens={tokens} label={t('sketchSave')} onPress={() => void saveNote()} />
            <AppButton tokens={tokens} variant="secondary" label={t('sketchSaveImage')} onPress={() => void saveImage()} />
            {editor.id ? (
              confirmDelete ? (
                <View style={{ gap: spacing.sm }}>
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
            </View>
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}
