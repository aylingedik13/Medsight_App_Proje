import type { StageDomEvent, StageDomNode } from '@/screens/scene-gestures';

export type SketchSurfaceBox = {
  getBoundingClientRect?: () => { left: number; top: number; width: number; height: number };
};

export function fitSketchSurface(
  imageWidth: number,
  imageHeight: number,
  maxWidth: number,
): { width: number; height: number } {
  const safeImageWidth = imageWidth > 0 ? imageWidth : 1;
  const safeImageHeight = imageHeight > 0 ? imageHeight : 1;
  const width = Math.max(1, maxWidth);
  const height = Math.max(1, (width * safeImageHeight) / safeImageWidth);
  return { width, height };
}

export function clampSketchPoint(
  x: number,
  y: number,
  width: number,
  height: number,
): { x: number; y: number } {
  return {
    x: Math.min(Math.max(0, x), Math.max(0, width)),
    y: Math.min(Math.max(0, y), Math.max(0, height)),
  };
}

export function sketchPointFromEvent(
  event: { locationX?: number; locationY?: number; pageX?: number; pageY?: number },
  surface: SketchSurfaceBox | null,
  size: { width: number; height: number },
): { x: number; y: number } {
  const rect = surface?.getBoundingClientRect?.();
  if (rect && typeof event.pageX === 'number' && typeof event.pageY === 'number') {
    return clampSketchPoint(event.pageX - rect.left, event.pageY - rect.top, size.width, size.height);
  }
  return clampSketchPoint(event.locationX ?? 0, event.locationY ?? 0, size.width, size.height);
}

export function lockSketchSurface(node: StageDomNode | null): () => void {
  if (!node?.addEventListener || !node.removeEventListener) {
    return () => undefined;
  }
  const block = (event: StageDomEvent) => {
    event.preventDefault();
  };
  const types = ['pointerdown', 'pointermove', 'touchstart', 'touchmove', 'selectstart', 'dragstart'] as const;
  for (const type of types) {
    node.addEventListener(type, block, { passive: false });
  }
  return () => {
    for (const type of types) {
      node.removeEventListener?.(type, block);
    }
  };
}
