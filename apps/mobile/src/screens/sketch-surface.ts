import type { SketchStroke } from '@medsight/shared';
import { Platform, type ViewStyle } from 'react-native';

import type { StageDomEvent, StageDomNode } from '@/screens/scene-gestures';

type WebOnlyViewStyle = ViewStyle & {
  userSelect?: 'none';
  touchAction?: 'none';
};

export function webSketchLockStyle(): ViewStyle | undefined {
  return Platform.select<ViewStyle | undefined>({
    web: {
      userSelect: 'none',
      touchAction: 'none',
    } as WebOnlyViewStyle,
    default: undefined,
  });
}

export const STAGE_ASPECT = 4 / 3;
export const EDITOR_ZOOM_MIN = 0.5;
export const EDITOR_ZOOM_MAX = 4;

export type SketchSurfaceBox = {
  getBoundingClientRect?: () => { left: number; top: number; width: number; height: number };
};

export type Size2 = { width: number; height: number };

export function fitStageBox(maxWidth: number, maxHeight: number, aspect = STAGE_ASPECT): Size2 {
  const safeAspect = aspect > 0 ? aspect : STAGE_ASPECT;
  const widthLimit = Math.max(1, maxWidth);
  const heightLimit = Math.max(1, maxHeight);
  const width = Math.max(1, Math.min(widthLimit, heightLimit * safeAspect));
  const height = Math.max(1, width / safeAspect);
  return { width, height };
}

export function fitSketchSurface(imageWidth: number, imageHeight: number, maxWidth: number): Size2 {
  const safeImageWidth = imageWidth > 0 ? imageWidth : 1;
  const safeImageHeight = imageHeight > 0 ? imageHeight : 1;
  const width = Math.max(1, maxWidth);
  const height = Math.max(1, (width * safeImageHeight) / safeImageWidth);
  return { width, height };
}

export function clampSketchPoint(x: number, y: number, width: number, height: number): { x: number; y: number } {
  return {
    x: Math.min(Math.max(0, x), Math.max(0, width)),
    y: Math.min(Math.max(0, y), Math.max(0, height)),
  };
}

export function mapViewPointToImage(
  viewX: number,
  viewY: number,
  viewSize: Size2,
  imageSize: Size2,
): { x: number; y: number } {
  const viewWidth = viewSize.width > 0 ? viewSize.width : 1;
  const viewHeight = viewSize.height > 0 ? viewSize.height : 1;
  return clampSketchPoint(
    (viewX / viewWidth) * imageSize.width,
    (viewY / viewHeight) * imageSize.height,
    imageSize.width,
    imageSize.height,
  );
}

export function untransformViewportPoint(
  x: number,
  y: number,
  viewSize: Size2,
  zoom: number,
  pan: { x: number; y: number },
): { x: number; y: number } {
  const safeZoom = zoom > 0 ? zoom : 1;
  const cx = viewSize.width / 2;
  const cy = viewSize.height / 2;
  return {
    x: (x - pan.x - cx) / safeZoom + cx,
    y: (y - pan.y - cy) / safeZoom + cy,
  };
}

export function sketchPointFromEvent(
  event: {
    locationX?: number;
    locationY?: number;
    pageX?: number;
    pageY?: number;
    clientX?: number;
    clientY?: number;
  },
  surface: SketchSurfaceBox | null,
  viewSize: Size2,
  imageSize: Size2 = viewSize,
  zoom = 1,
  pan: { x: number; y: number } = { x: 0, y: 0 },
): { x: number; y: number } {
  const rect = surface?.getBoundingClientRect?.();
  const scrollX = typeof window !== 'undefined' && typeof window.scrollX === 'number' ? window.scrollX : 0;
  const scrollY = typeof window !== 'undefined' && typeof window.scrollY === 'number' ? window.scrollY : 0;
  const local =
    rect && typeof event.clientX === 'number' && typeof event.clientY === 'number'
      ? {
          x: event.clientX - rect.left,
          y: event.clientY - rect.top,
          size: { width: rect.width, height: rect.height },
        }
      : rect && typeof event.pageX === 'number' && typeof event.pageY === 'number'
        ? {
            x: event.pageX - scrollX - rect.left,
            y: event.pageY - scrollY - rect.top,
            size: { width: rect.width, height: rect.height },
          }
        : { x: event.locationX ?? 0, y: event.locationY ?? 0, size: viewSize };
  const plain = untransformViewportPoint(local.x, local.y, local.size, zoom, pan);
  return mapViewPointToImage(plain.x, plain.y, local.size, imageSize);
}

export function clampEditorPan(x: number, y: number, viewSize: Size2, zoom: number): { x: number; y: number } {
  const extraX = Math.max(0, (viewSize.width * zoom - viewSize.width) / 2);
  const extraY = Math.max(0, (viewSize.height * zoom - viewSize.height) / 2);
  const nextX = Math.min(extraX, Math.max(-extraX, x));
  const nextY = Math.min(extraY, Math.max(-extraY, y));
  return {
    x: nextX === 0 ? 0 : nextX,
    y: nextY === 0 ? 0 : nextY,
  };
}

export function lockSketchSurface(node: StageDomNode | null): () => void {
  if (!node?.addEventListener || !node.removeEventListener) {
    return () => undefined;
  }
  const styled = node as StageDomNode & { style?: { userSelect?: string; touchAction?: string } };
  if (styled.style) {
    styled.style.userSelect = 'none';
    styled.style.touchAction = 'none';
  }
  const block = (event: StageDomEvent) => {
    event.preventDefault();
  };
  // pointerdown iptal edilirse tarayıcı uyumlu mouse olaylarını keser; PanResponder web'de mousedown dinler.
  const types = ['touchstart', 'touchmove', 'selectstart', 'dragstart'] as const;
  for (const type of types) {
    node.addEventListener(type, block, { passive: false });
  }
  return () => {
    for (const type of types) {
      node.removeEventListener?.(type, block);
    }
  };
}

export function bindEditorPanControls(
  node: StageDomNode,
  options: {
    getPan: () => { x: number; y: number };
    setPan: (value: { x: number; y: number }) => void;
    getViewSize: () => Size2;
    getZoom: () => number;
  },
): () => void {
  if (!node.addEventListener || !node.removeEventListener) {
    return () => undefined;
  }
  let panning = false;
  let startX = 0;
  let startY = 0;
  let originX = 0;
  let originY = 0;

  const onContextMenu = (event: StageDomEvent) => {
    event.preventDefault();
  };
  const onPointerDown = (event: StageDomEvent) => {
    if (event.button !== 2) return;
    event.preventDefault();
    panning = true;
    startX = event.clientX ?? 0;
    startY = event.clientY ?? 0;
    const pan = options.getPan();
    originX = pan.x;
    originY = pan.y;
  };
  const onPointerMove = (event: StageDomEvent) => {
    if (!panning) return;
    options.setPan(
      clampEditorPan(
        originX + ((event.clientX ?? startX) - startX),
        originY + ((event.clientY ?? startY) - startY),
        options.getViewSize(),
        options.getZoom(),
      ),
    );
  };
  const onPointerUp = () => {
    panning = false;
  };

  node.addEventListener('contextmenu', onContextMenu);
  node.addEventListener('mousedown', onPointerDown);
  const canListenWindow = typeof window !== 'undefined' && typeof window.addEventListener === 'function';
  if (canListenWindow) {
    window.addEventListener('mousemove', onPointerMove as unknown as EventListener);
    window.addEventListener('mouseup', onPointerUp);
  }
  return () => {
    node.removeEventListener?.('contextmenu', onContextMenu);
    node.removeEventListener?.('mousedown', onPointerDown);
    if (canListenWindow) {
      window.removeEventListener('mousemove', onPointerMove as unknown as EventListener);
      window.removeEventListener('mouseup', onPointerUp);
    }
  };
}

type HtmlCanvas = {
  width: number;
  height: number;
  getContext: (kind: '2d') => HtmlCanvasContext | null;
  toDataURL: (type?: string, quality?: number) => string;
};

type HtmlCanvasContext = {
  drawImage: (image: HtmlImage, x: number, y: number, width: number, height: number) => void;
  fillStyle: string;
  beginPath: () => void;
  arc: (x: number, y: number, radius: number, start: number, end: number) => void;
  fill: () => void;
};

type HtmlImage = {
  onload: (() => void) | null;
  onerror: (() => void) | null;
  src: string;
  width: number;
  height: number;
};

export async function composeSketchImage(
  imageUri: string,
  strokes: SketchStroke[],
  imageSize: Size2,
  background: string,
): Promise<string> {
  const doc = (globalThis as { document?: { createElement: (tag: string) => HtmlCanvas } }).document;
  const ImageCtor = (globalThis as { Image?: new () => HtmlImage }).Image;
  if (!doc || !ImageCtor) return imageUri;
  const canvas = doc.createElement('canvas');
  const width = Math.max(1, Math.round(imageSize.width));
  const height = Math.max(1, Math.round(imageSize.height));
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) return imageUri;
  const image = await loadHtmlImage(ImageCtor, imageUri);
  context.drawImage(image, 0, 0, width, height);
  for (const stroke of strokes) {
    context.fillStyle = stroke.tool === 'eraser' ? background : stroke.color;
    for (const point of stroke.points) {
      context.beginPath();
      context.arc(point.x, point.y, Math.max(0.5, stroke.width / 2), 0, Math.PI * 2);
      context.fill();
    }
  }
  return canvas.toDataURL('image/jpeg', 0.92);
}

function loadHtmlImage(ImageCtor: new () => HtmlImage, uri: string): Promise<HtmlImage> {
  return new Promise((resolve, reject) => {
    const image = new ImageCtor();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Görüntü yüklenemedi'));
    image.src = uri;
  });
}
