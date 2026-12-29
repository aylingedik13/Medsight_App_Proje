import {
  canOpen3d,
  defaultSceneState,
  detailLabels,
  getVerifiedModel,
  matchVerifiedModel,
  nextLayerOpacity,
  radius,
  spacing,
  touchTarget,
  typography,
  type AnatomyLayer,
  type AnatomyPin,
  type StudySummary,
  type ThemeTokens,
} from '@medsight/shared';
import { memo, useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { KeyboardAvoidingView, PanResponder, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';

import { apiFetch } from '@/auth/session';
import { AppButton } from '@/components/ui/app-button';
import { AppText } from '@/components/ui/app-text';
import { SceneInfoButton, SceneInfoPanel } from '@/components/ui/scene-info-panel';
import { ScreenState } from '@/components/ui/screen-state';
import { useCopy } from '@/i18n/use-copy';
import { ReliefPanel } from '@/screens/relief-panel';
import {
  HEART_ZOOM_MAX,
  HEART_ZOOM_MIN,
  bindStageControls,
  clampPan,
  clampZoom,
  pinchDistance,
  touchMidpoint,
  type StageDomNode,
} from '@/screens/scene-gestures';
import { useAppStore } from '@/state/app-store';
import { useDetailBack } from '@/state/use-detail-back';

const layerLabelKey = {
  myocardium: 'anatomyLayerMuscle',
  vessels: 'anatomyLayerVessels',
  valves: 'anatomyLayerValves',
} as const;

export function detectWebGl(os: typeof Platform.OS = Platform.OS): boolean {
  if (os !== 'web') {
    return true;
  }
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
    return false;
  }
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl') || canvas.getContext('experimental-webgl'));
  } catch {
    return false;
  }
}

const HeartStage = memo(function HeartStage({
  tokens,
  zoom,
  pan,
  myocardiumVisible,
  myocardiumOpacity,
  pins,
  locale,
  addNoteLabel,
  onAddPin,
  onSelectPin,
}: {
  tokens: ThemeTokens;
  zoom: number;
  pan: { x: number; y: number };
  myocardiumVisible: boolean;
  myocardiumOpacity: number;
  pins: AnatomyPin[];
  locale: string;
  addNoteLabel: string;
  onAddPin: () => void;
  onSelectPin: (id: string) => void;
}) {
  return (
    <View
      testID="anatomy-heart-stage"
      style={{
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: 220,
        transform: [{ translateX: pan.x }, { translateY: pan.y }, { scale: zoom }],
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={addNoteLabel}
        onPress={onAddPin}
        style={{
          width: 168,
          height: 150,
          maxWidth: '80%',
          minHeight: touchTarget,
          borderRadius: radius.pill,
          backgroundColor: tokens.accentSoft,
          borderWidth: 2,
          borderColor: tokens.accent,
          opacity: myocardiumVisible ? myocardiumOpacity : 0.15,
        }}
      />
      {pins.map((pin) => (
        <Pressable
          key={pin.id}
          accessibilityRole="button"
          accessibilityLabel={`${pin.index} ${locale === 'en' ? pin.labelEn : pin.labelTr}`}
          onPress={() => onSelectPin(pin.id)}
          style={{
            position: 'absolute',
            left: `${pin.x * 100}%`,
            top: `${pin.y * 100}%`,
            minWidth: touchTarget,
            minHeight: touchTarget,
            borderRadius: radius.pill,
            borderWidth: 2,
            borderColor: tokens.accent,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: tokens.surface,
          }}
        >
          <AppText tokens={tokens} weight="bold">
            {String(pin.index)}
          </AppText>
        </Pressable>
      ))}
    </View>
  );
});

export function AnatomyStudioScreen({ tokens }: { tokens: ThemeTokens }) {
  const { t, locale } = useCopy();
  const status = useAppStore((state) => state.screenStatus);
  const setScreenStatus = useAppStore((state) => state.setScreenStatus);
  const connection = useAppStore((state) => state.connection);
  const sceneId = useAppStore((state) => state.anatomySceneId);
  const query = useAppStore((state) => state.anatomyQuery);
  const fontScale = useAppStore((state) => state.fontScale);
  const setRoute = useAppStore((state) => state.setRoute);
  const openPlantCell = useAppStore((state) => state.openPlantCell);
  const model = sceneId ? getVerifiedModel(sceneId) : matchVerifiedModel(query).model;
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [view3d, setView3d] = useState(false);
  const [layers, setLayers] = useState<AnatomyLayer[]>(model?.layers ?? []);
  const [pins, setPins] = useState<AnatomyPin[]>(model?.pins ?? []);
  const [selectedPinId, setSelectedPinId] = useState<string | null>(model?.pins[0]?.id ?? null);
  const [pinNoteDraft, setPinNoteDraft] = useState(model?.pins[0]?.note ?? '');
  const [message, setMessage] = useState<string | null>(null);
  const [summary, setSummary] = useState<StudySummary | null>(null);
  const [infoOpen, setInfoOpen] = useState(false);
  const webgl = detectWebGl();
  const allow3d = canOpen3d({ webgl, weakDevice: false });
  const stageRef = useRef<ComponentRef<typeof View>>(null);
  const zoomRef = useRef(1);
  const panRef = useRef({ x: 0, y: 0 });
  const pinchGestureRef = useRef({ distance: 0, midX: 0, midY: 0, panX: 0, panY: 0 });
  useEffect(() => {
    zoomRef.current = zoom;
    panRef.current = pan;
  }, [zoom, pan]);
  const noteFieldMinHeight = typography.lineHeight.md * fontScale * 4 + spacing.md;

  const [sceneModelId, setSceneModelId] = useState(model?.id ?? null);
  if (model && model.id !== sceneModelId) {
    const initial = defaultSceneState(model);
    setSceneModelId(model.id);
    setLayers(initial.layers);
    setPins(initial.pins);
    setSelectedPinId(initial.pins[0]?.id ?? null);
    setPinNoteDraft(initial.pins[0]?.note ?? '');
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setView3d(false);
  }

  useEffect(() => {
    let cancelled = false;
    async function loadSummary() {
      if (connection === 'offline') return;
      try {
        const response = await apiFetch('/study/summaries');
        if (!response.ok) return;
        const body: unknown = await response.json();
        if (!body || typeof body !== 'object' || !('summaries' in body) || !Array.isArray(body.summaries)) {
          return;
        }
        const first = body.summaries[0] as StudySummary | undefined;
        if (!cancelled && first) setSummary(first);
      } catch {
        if (!cancelled) setSummary(null);
      }
    }
    void loadSummary();
    return () => {
      cancelled = true;
    };
  }, [connection]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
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
      zoomMin: HEART_ZOOM_MIN,
      zoomMax: HEART_ZOOM_MAX,
    });
  }, [model?.id, status]);

  const [stageHandlers, setStageHandlers] = useState<ReturnType<typeof PanResponder.create>['panHandlers'] | null>(null);
  useEffect(() => {
    setStageHandlers(
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: (_event, gesture) => Math.abs(gesture.dx) > 4 || Math.abs(gesture.dy) > 4,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (event) => {
          const pinchGesture = pinchGestureRef.current;
          pinchGesture.distance = pinchDistance(event.nativeEvent.touches);
          const mid = touchMidpoint(event.nativeEvent.touches);
          pinchGesture.midX = mid.x;
          pinchGesture.midY = mid.y;
          pinchGesture.panX = panRef.current.x;
          pinchGesture.panY = panRef.current.y;
        },
        onPanResponderMove: (event, gesture) => {
          const pinchGesture = pinchGestureRef.current;
          const touches = event.nativeEvent.touches;
          if (touches.length >= 2) {
            const next = pinchDistance(touches);
            const mid = touchMidpoint(touches);
            if (pinchGesture.distance > 0 && next > 0) {
              const zoomed = clampZoom(zoomRef.current * (next / pinchGesture.distance), HEART_ZOOM_MIN, HEART_ZOOM_MAX);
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
          const nextPan = clampPan(pinchGesture.panX + gesture.dx, pinchGesture.panY + gesture.dy);
          panRef.current = nextPan;
          setPan(nextPan);
        },
        onPanResponderRelease: () => {
          pinchGestureRef.current.distance = 0;
        },
      }).panHandlers,
    );
  }, []);

  const selectedPin = pins.find((pin) => pin.id === selectedPinId) ?? null;
  const details = useMemo(
    () => (model ? detailLabels(model, zoom, locale === 'en' ? 'en' : 'tr') : []),
    [locale, model, zoom],
  );
  const myocardium = layers.find((layer) => layer.id === 'myocardium');

  const commitPinNote = useCallback(() => {
    if (!selectedPinId) return;
    setPins((items) => items.map((pin) => (pin.id === selectedPinId ? { ...pin, note: pinNoteDraft } : pin)));
  }, [pinNoteDraft, selectedPinId, setPins]);

  const handleAddPin = useCallback(() => {
    setPins((items) => {
      const nextIndex = items.length + 1;
      const pin: AnatomyPin = {
        id: `pin-${nextIndex}`,
        index: nextIndex,
        labelTr: t('anatomyAddNote'),
        labelEn: t('anatomyAddNote'),
        x: 0.5,
        y: 0.5,
        note: '',
      };
      setSelectedPinId(pin.id);
      setPinNoteDraft('');
      return [...items, pin];
    });
  }, [setPinNoteDraft, setPins, setSelectedPinId, t]);

  const handleSelectPin = useCallback(
    (id: string) => {
      setPins((items) => {
        const committed = selectedPinId
          ? items.map((pin) => (pin.id === selectedPinId ? { ...pin, note: pinNoteDraft } : pin))
          : items;
        const next = committed.find((pin) => pin.id === id);
        setSelectedPinId(id);
        setPinNoteDraft(next?.note ?? '');
        return committed;
      });
    },
    [pinNoteDraft, selectedPinId, setPinNoteDraft, setPins, setSelectedPinId],
  );

  useDetailBack(infoOpen, () => setInfoOpen(false));

  function pinsWithDraft(): AnatomyPin[] {
    if (!selectedPinId) return pins;
    return pins.map((pin) => (pin.id === selectedPinId ? { ...pin, note: pinNoteDraft } : pin));
  }

  async function saveScene() {
    if (!model) return;
    if (connection === 'offline') {
      setMessage(t('offlineBanner'));
      return;
    }
    const nextPins = pinsWithDraft();
    setPins(nextPins);
    try {
      const response = await apiFetch('/anatomy/saves', {
        method: 'POST',
        body: JSON.stringify({
          schema_version: 1,
          modelId: model.id,
          zoom,
          view: view3d && allow3d ? '3d' : '2d',
          layers: layers.map((layer) => ({ id: layer.id, visible: layer.visible, opacity: layer.opacity })),
          pins: nextPins,
        }),
      });
      setMessage(response.ok ? t('anatomySaved') : t('anatomySaveFailed'));
    } catch {
      setMessage(t('anatomySaveFailed'));
    }
  }

  async function generateQuestions() {
    if (!model) return;
    if (connection === 'offline') {
      setMessage(t('offlineBanner'));
      return;
    }
    try {
      const response = await apiFetch('/study/quiz', {
        method: 'POST',
        body: JSON.stringify({
          schema_version: 1,
          noteText: pins.map((pin) => pin.labelTr).join('. '),
          sceneMarkers: pins.map((pin) => (locale === 'en' ? pin.labelEn : pin.labelTr)),
        }),
      });
      setMessage(response.ok ? t('studyQuizDone') : t('studyFailed'));
    } catch {
      setMessage(t('studyFailed'));
    }
  }

  if (status !== 'ready' && status !== 'offline') {
    return <ScreenState tokens={tokens} status={status} onRetry={() => setScreenStatus('ready')} />;
  }

  const reliefExplanations = [t('reliefTitle'), t('reliefHint'), t('reliefNotAnatomy'), t('educationWarning')];

  if (!model) {
    return (
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <View style={{ flex: 1 }}>
            <AppText tokens={tokens} size="lg" weight="bold" accessibilityRole="header">
              {t('lesson3d')}
            </AppText>
          </View>
          <SceneInfoButton tokens={tokens} onPress={() => setInfoOpen(true)} />
        </View>
        <AppText tokens={tokens}>{query ? t('anatomyNoModel') : t('anatomyEmpty')}</AppText>
        <AppButton tokens={tokens} label={t('plantCellOpen')} onPress={() => openPlantCell()} />
        <ReliefPanel tokens={tokens} />
        <SceneInfoPanel
          tokens={tokens}
          visible={infoOpen}
          explanations={reliefExplanations}
          sources={[]}
          onClose={() => setInfoOpen(false)}
        />
      </ScrollView>
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: selectedPin ? 280 : 96 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm }}>
          <View style={{ flex: 1 }}>
            <AppText tokens={tokens} size="lg" weight="bold" accessibilityRole="header">
              {locale === 'en' ? model.titleEn : model.titleTr}
            </AppText>
          </View>
          <SceneInfoButton tokens={tokens} onPress={() => setInfoOpen(true)} />
          <AppButton
            tokens={tokens}
            variant="secondary"
            label={view3d && allow3d ? t('anatomyView3d') : t('anatomyView2d')}
            onPress={() => {
              if (!allow3d) {
                setView3d(false);
                setMessage(t('anatomyFallback'));
                return;
              }
              setView3d((value) => !value);
            }}
          />
        </View>
        <AppButton tokens={tokens} variant="secondary" label={t('plantCellOpen')} onPress={() => openPlantCell()} />
        {!allow3d ? (
          <AppText tokens={tokens} size="sm" tone="muted">
            {t('anatomyFallback')}
          </AppText>
        ) : null}

        <View
          ref={stageRef}
          {...(stageHandlers ?? {})}
          style={{
            minHeight: 280,
            borderRadius: radius.lg,
            backgroundColor: tokens.cardMedia,
            padding: spacing.lg,
            overflow: 'hidden',
          }}
        >
          <View style={{ position: 'absolute', right: spacing.md, top: spacing.md, gap: spacing.sm, zIndex: 2 }}>
            <ToolButton
              tokens={tokens}
              label={t('anatomyAddNote')}
              selected
              onPress={() => setSelectedPinId(pins[0]?.id ?? null)}
            />
            <ToolButton
              tokens={tokens}
              label={t('anatomyZoomIn')}
              onPress={() => {
                const next = clampZoom(zoom + 0.3, HEART_ZOOM_MIN, HEART_ZOOM_MAX);
                zoomRef.current = next;
                setZoom(next);
              }}
            />
            <ToolButton tokens={tokens} label={t('anatomyLayers')} onPress={() => setInfoOpen(true)} />
          </View>
          <HeartStage
            tokens={tokens}
            zoom={zoom}
            pan={pan}
            myocardiumVisible={myocardium?.visible ?? true}
            myocardiumOpacity={myocardium?.opacity ?? 1}
            pins={pins}
            locale={locale}
            addNoteLabel={t('anatomyAddNote')}
            onAddPin={handleAddPin}
            onSelectPin={handleSelectPin}
          />
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          <AppButton
            tokens={tokens}
            variant="secondary"
            label={t('anatomyZoomOut')}
            onPress={() => {
              const next = clampZoom(zoom - 0.3, HEART_ZOOM_MIN, HEART_ZOOM_MAX);
              zoomRef.current = next;
              setZoom(next);
            }}
          />
          <AppButton
            tokens={tokens}
            variant="secondary"
            label={t('plantCellReset')}
            onPress={() => {
              setZoom(1);
              setPan({ x: 0, y: 0 });
              zoomRef.current = 1;
              panRef.current = { x: 0, y: 0 };
            }}
          />
          {layers.map((layer) => (
            <Pressable
              key={layer.id}
              accessibilityRole="button"
              accessibilityLabel={`${t(layerLabelKey[layer.id])} ${layer.visible ? t('anatomyLayerOn') : t('anatomyLayerOff')}`}
              onPress={() =>
                setLayers((items) =>
                  items.map((item) => (item.id === layer.id ? { ...item, visible: !item.visible } : item)),
                )
              }
              onLongPress={() =>
                setLayers((items) =>
                  items.map((item) =>
                    item.id === layer.id ? { ...item, opacity: nextLayerOpacity(item.opacity) } : item,
                  ),
                )
              }
              style={{
                minHeight: touchTarget,
                paddingHorizontal: spacing.md,
                borderRadius: radius.pill,
                borderWidth: 1,
                borderColor: tokens.accent,
                backgroundColor: layer.visible ? tokens.badgeBg : tokens.surface,
                justifyContent: 'center',
              }}
            >
              <AppText tokens={tokens} size="sm" style={{ color: layer.visible ? tokens.badgeText : tokens.text }}>
                {layer.visible ? '◉' : '○'} {t(layerLabelKey[layer.id])}
              </AppText>
            </Pressable>
          ))}
        </View>
        {summary ? (
          <View style={{ gap: spacing.sm }}>
            <AppText tokens={tokens} weight="semibold">
              {t('anatomySummaryTitle')}
            </AppText>
            {summary.items.map((item) => (
              <AppText key={`${item.page}-${item.text}`} tokens={tokens} size="sm">
                {item.text} · {t('studyPage')} {item.page}
              </AppText>
            ))}
          </View>
        ) : (
          <AppButton tokens={tokens} variant="secondary" label={t('anatomyOpenNotes')} onPress={() => setRoute('lectureNotes')} />
        )}

        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <View style={{ flex: 1 }}>
            <AppButton tokens={tokens} variant="secondary" label={t('anatomySave')} onPress={() => void saveScene()} />
          </View>
          <View style={{ flex: 1 }}>
            <AppButton tokens={tokens} label={t('anatomyGenerate')} onPress={() => void generateQuestions()} />
          </View>
        </View>
        {message ? (
          <AppText tokens={tokens} size="sm" accessibilityLiveRegion="polite">
            {message}
          </AppText>
        ) : null}
        {connection === 'offline' ? (
          <AppText tokens={tokens} size="sm" tone="muted">
            {t('readOnlyCache')}
          </AppText>
        ) : null}
        <ReliefPanel tokens={tokens} />
        <SceneInfoPanel
          tokens={tokens}
          visible={infoOpen}
          explanations={[
            t('anatomyVerified'),
            t('anatomyGestureHint'),
            `${t('anatomyDetail')}: ${details.join(' · ')}`,
            t('anatomyOpacityHint'),
            ...reliefExplanations,
          ]}
          sources={[{ text: `${model.source} · ${model.license}`, lockTranslate: true }]}
          onClose={() => setInfoOpen(false)}
        />
      </ScrollView>
      {selectedPin ? (
        <View
          style={{
            borderTopWidth: 1,
            borderTopColor: tokens.border,
            backgroundColor: tokens.bg,
            padding: spacing.md,
            gap: spacing.sm,
          }}
        >
          <AppText tokens={tokens} weight="semibold">
            {selectedPin.index} · {locale === 'en' ? selectedPin.labelEn : selectedPin.labelTr}
            {selectedPin.labelLatin ? ` · ${t('latinName')}: ${selectedPin.labelLatin}` : ''}
          </AppText>
          <TextInput
            accessibilityLabel={t('anatomyNoteEdit')}
            value={pinNoteDraft}
            onChangeText={setPinNoteDraft}
            onBlur={commitPinNote}
            placeholder={t('anatomyNoteEdit')}
            placeholderTextColor={tokens.muted}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
            style={{
              minHeight: noteFieldMinHeight,
              color: tokens.text,
              borderWidth: 1,
              borderColor: tokens.border,
              borderRadius: radius.md,
              paddingHorizontal: spacing.md,
              paddingVertical: spacing.sm,
              fontSize: typography.size.md * fontScale,
              lineHeight: typography.lineHeight.md * fontScale,
            }}
          />
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

function ToolButton({
  tokens,
  label,
  onPress,
  selected = false,
}: {
  tokens: ThemeTokens;
  label: string;
  onPress: () => void;
  selected?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={{
        minWidth: touchTarget,
        minHeight: touchTarget,
        borderRadius: radius.md,
        backgroundColor: selected ? tokens.accentFill : tokens.surfaceMuted,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: spacing.sm,
      }}
    >
      <AppText tokens={tokens} size="sm" tone={selected ? 'fill' : 'text'}>
        {label}
      </AppText>
    </Pressable>
  );
}
