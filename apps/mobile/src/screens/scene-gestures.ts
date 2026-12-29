export const PLANT_ZOOM_MIN = 0.4;
export const PLANT_ZOOM_MAX = 3;
export const HEART_ZOOM_MIN = 0.7;
export const HEART_ZOOM_MAX = 4;
export const ROTATE_SPEED = 0.004;
export const ROTATE_MAX_STEP = 0.08;
export const PAN_LIMIT = 96;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function clampZoom(value: number, min: number, max: number): number {
  return Number(clamp(value, min, max).toFixed(2));
}

export function clampPan(x: number, y: number, limit = PAN_LIMIT): { x: number; y: number } {
  return {
    x: Number(clamp(x, -limit, limit).toFixed(1)),
    y: Number(clamp(y, -limit, limit).toFixed(1)),
  };
}

export function stepRotation(current: number, delta: number): number {
  const stepped = clamp(delta * ROTATE_SPEED, -ROTATE_MAX_STEP, ROTATE_MAX_STEP);
  return current + stepped;
}

export function pinchDistance(touches: ReadonlyArray<{ pageX: number; pageY: number }> | undefined): number {
  const first = touches?.[0];
  const second = touches?.[1];
  if (!first || !second) return 0;
  return Math.hypot(first.pageX - second.pageX, first.pageY - second.pageY);
}

export function touchMidpoint(
  touches: ReadonlyArray<{ pageX: number; pageY: number }> | undefined,
): { x: number; y: number } {
  const first = touches?.[0];
  const second = touches?.[1];
  if (!first || !second) return { x: 0, y: 0 };
  return { x: (first.pageX + second.pageX) / 2, y: (first.pageY + second.pageY) / 2 };
}

export type StageDomEvent = {
  deltaY?: number;
  preventDefault: () => void;
  button?: number;
  shiftKey?: boolean;
  clientX?: number;
  clientY?: number;
};

export type StageDomNode = {
  addEventListener?: (
    type: string,
    listener: (event: StageDomEvent) => void,
    options?: { passive: boolean },
  ) => void;
  removeEventListener?: (type: string, listener: (event: StageDomEvent) => void) => void;
};

export function bindStageControls(
  node: StageDomNode,
  options: {
    getZoom: () => number;
    getPan: () => { x: number; y: number };
    setZoom: (value: number) => void;
    setPan: (value: { x: number; y: number }) => void;
    zoomMin: number;
    zoomMax: number;
  },
): () => void {
  if (!node.addEventListener || !node.removeEventListener) {
    return () => undefined;
  }
  const zoomBatch = createRafBatcher<number>(options.setZoom);
  const panBatch = createRafBatcher<{ x: number; y: number }>(options.setPan);
  let panning = false;
  let startX = 0;
  let startY = 0;
  let originX = 0;
  let originY = 0;

  const onWheel = (event: StageDomEvent) => {
    event.preventDefault();
    const delta = (event.deltaY ?? 0) > 0 ? -0.1 : 0.1;
    const next = clampZoom(options.getZoom() + delta, options.zoomMin, options.zoomMax);
    zoomBatch.push(next);
  };
  const onContextMenu = (event: StageDomEvent) => {
    event.preventDefault();
  };
  const onPointerDown = (event: StageDomEvent) => {
    if (event.button !== 2 && event.shiftKey !== true) return;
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
    panBatch.push(clampPan(originX + ((event.clientX ?? startX) - startX), originY + ((event.clientY ?? startY) - startY)));
  };
  const onPointerUp = () => {
    panning = false;
  };

  node.addEventListener('wheel', onWheel, { passive: false });
  node.addEventListener('contextmenu', onContextMenu);
  node.addEventListener('mousedown', onPointerDown);
  const canListenWindow = typeof window !== 'undefined' && typeof window.addEventListener === 'function';
  if (canListenWindow) {
    window.addEventListener('mousemove', onPointerMove as unknown as EventListener);
    window.addEventListener('mouseup', onPointerUp);
  }
  return () => {
    zoomBatch.cancel();
    panBatch.cancel();
    node.removeEventListener?.('wheel', onWheel);
    node.removeEventListener?.('contextmenu', onContextMenu);
    node.removeEventListener?.('mousedown', onPointerDown);
    if (canListenWindow) {
      window.removeEventListener('mousemove', onPointerMove as unknown as EventListener);
      window.removeEventListener('mouseup', onPointerUp);
    }
  };
}

export function createRafBatcher<T>(apply: (value: T) => void): {
  push: (value: T) => void;
  flush: () => void;
  cancel: () => void;
} {
  let frame = 0;
  let pending: T | null = null;
  const schedule = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : (cb: FrameRequestCallback) => setTimeout(() => cb(0), 16) as unknown as number;
  const cancelFrame = typeof cancelAnimationFrame === 'function' ? cancelAnimationFrame : (id: number) => clearTimeout(id);

  return {
    push(value: T) {
      pending = value;
      if (frame) return;
      frame = schedule(() => {
        frame = 0;
        if (pending !== null) {
          const next = pending;
          pending = null;
          apply(next);
        }
      });
    },
    flush() {
      if (frame) {
        cancelFrame(frame);
        frame = 0;
      }
      if (pending !== null) {
        const next = pending;
        pending = null;
        apply(next);
      }
    },
    cancel() {
      if (frame) cancelFrame(frame);
      frame = 0;
      pending = null;
    },
  };
}
