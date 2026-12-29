import {
  bindEditorPanControls,
  clampEditorPan,
  clampSketchPoint,
  fitSketchSurface,
  fitStageBox,
  lockSketchSurface,
  mapViewPointToImage,
  sketchPointFromEvent,
  untransformViewportPoint,
  webSketchLockStyle,
} from '../screens/sketch-surface';

describe('çizim yüzeyi', () => {
  it('sahne kutusunu 4:3 oranda sığdırır', () => {
    expect(fitStageBox(400, 600)).toEqual({ width: 400, height: 300 });
    expect(fitStageBox(800, 240)).toEqual({ width: 320, height: 240 });
  });

  it('geçersiz sahne ölçüsünde güvenli kutu kullanır', () => {
    expect(fitStageBox(0, 0)).toEqual({ width: 1, height: 1 });
  });

  it('yüzeyi görüntü oranında sığdırır', () => {
    expect(fitSketchSurface(400, 200, 200)).toEqual({ width: 200, height: 100 });
    expect(fitSketchSurface(200, 400, 100)).toEqual({ width: 100, height: 200 });
  });

  it('geçersiz görüntü boyutunda güvenli oran kullanır', () => {
    expect(fitSketchSurface(0, 0, 80)).toEqual({ width: 80, height: 80 });
    expect(fitSketchSurface(10, 10, 0)).toEqual({ width: 1, height: 1 });
  });

  it('noktayı görüntü kutusuna kilitler', () => {
    expect(clampSketchPoint(-4, 90, 40, 50)).toEqual({ x: 0, y: 50 });
    expect(clampSketchPoint(12, 8, 40, 50)).toEqual({ x: 12, y: 8 });
  });

  it('görünüm noktasını görüntü oranına çevirir', () => {
    expect(mapViewPointToImage(50, 25, { width: 100, height: 50 }, { width: 1, height: 1 })).toEqual({ x: 0.5, y: 0.5 });
  });

  it('yakınlaştırmayı geri alıp dokunulan yeri bulur', () => {
    expect(untransformViewportPoint(50, 25, { width: 100, height: 50 }, 1, { x: 0, y: 0 })).toEqual({ x: 50, y: 25 });
    expect(untransformViewportPoint(50, 25, { width: 100, height: 50 }, 2, { x: 0, y: 0 })).toEqual({ x: 50, y: 25 });
    expect(untransformViewportPoint(70, 25, { width: 100, height: 50 }, 2, { x: 0, y: 0 })).toEqual({ x: 60, y: 25 });
  });

  it('sayfa koordinatını görüntü kutusuna çevirir', () => {
    const surface = {
      getBoundingClientRect: () => ({ left: 20, top: 40, width: 100, height: 80 }),
    };
    expect(sketchPointFromEvent({ pageX: 50, pageY: 70, locationX: 999, locationY: 999 }, surface, { width: 100, height: 80 })).toEqual({
      x: 30,
      y: 30,
    });
    expect(sketchPointFromEvent({ pageX: 4, pageY: 200 }, surface, { width: 100, height: 80 })).toEqual({ x: 0, y: 80 });
  });

  it('kutu yoksa dokunma koordinatını kullanır', () => {
    expect(sketchPointFromEvent({ locationX: 18, locationY: 9 }, null, { width: 40, height: 20 })).toEqual({ x: 18, y: 9 });
    expect(sketchPointFromEvent({ locationX: -2, locationY: 40 }, null, { width: 40, height: 20 })).toEqual({ x: 0, y: 20 });
  });

  it('yakınlaşmış görünümde kaydırmayı sınırlar', () => {
    expect(clampEditorPan(80, -80, { width: 100, height: 50 }, 1)).toEqual({ x: 0, y: 0 });
    expect(clampEditorPan(80, -80, { width: 100, height: 50 }, 2)).toEqual({ x: 50, y: -25 });
  });

  it('web kilidi native tarafta stil eklemez', () => {
    expect(webSketchLockStyle()).toBeUndefined();
  });

  it('sürüklemede varsayılan seçimi keser', () => {
    const listeners = new Map<string, (event: { preventDefault: () => void }) => void>();
    const node = {
      addEventListener: (type: string, listener: (event: { preventDefault: () => void }) => void) => {
        listeners.set(type, listener);
      },
      removeEventListener: (type: string) => {
        listeners.delete(type);
      },
    };
    const unlock = lockSketchSurface(node);
    const preventDefault = jest.fn();
    listeners.get('selectstart')?.({ preventDefault });
    listeners.get('touchmove')?.({ preventDefault });
    expect(preventDefault).toHaveBeenCalledTimes(2);
    expect(listeners.has('pointerdown')).toBe(false);
    expect(listeners.has('pointermove')).toBe(false);
    unlock();
    expect(listeners.size).toBe(0);
  });

  it('istemci koordinatını görüntü kutusuna çevirir', () => {
    const surface = {
      getBoundingClientRect: () => ({ left: 20, top: 40, width: 100, height: 80 }),
    };
    expect(sketchPointFromEvent({ clientX: 50, clientY: 70, pageX: 999, pageY: 999 }, surface, { width: 100, height: 80 })).toEqual({
      x: 30,
      y: 30,
    });
  });

  it('sağ tuş sürüklemesi editörü kaydırır', () => {
    const listeners = new Map<string, (event: { preventDefault: () => void; button?: number; clientX?: number; clientY?: number }) => void>();
    const node = {
      addEventListener: (
        type: string,
        listener: (event: { preventDefault: () => void; button?: number; clientX?: number; clientY?: number }) => void,
      ) => {
        listeners.set(type, listener);
      },
      removeEventListener: (type: string) => {
        listeners.delete(type);
      },
    };
    let pan = { x: 0, y: 0 };
    const windowListeners = new Map<string, (event: { clientX?: number; clientY?: number }) => void>();
    const hadAdd = typeof window.addEventListener === 'function';
    const originalAdd = hadAdd ? window.addEventListener : undefined;
    const originalRemove = typeof window.removeEventListener === 'function' ? window.removeEventListener : undefined;
    window.addEventListener = ((type: string, listener: (event: { clientX?: number; clientY?: number }) => void) => {
      windowListeners.set(type, listener);
    }) as typeof window.addEventListener;
    window.removeEventListener = ((type: string) => {
      windowListeners.delete(type);
    }) as typeof window.removeEventListener;
    const unbind = bindEditorPanControls(node, {
      getPan: () => pan,
      setPan: (value) => {
        pan = value;
      },
      getViewSize: () => ({ width: 100, height: 50 }),
      getZoom: () => 2,
    });
    listeners.get('mousedown')?.({ preventDefault: () => undefined, button: 2, clientX: 10, clientY: 10 });
    windowListeners.get('mousemove')?.({ clientX: 30, clientY: 18 });
    expect(pan.x).not.toBe(0);
    unbind();
    if (originalAdd) window.addEventListener = originalAdd;
    if (originalRemove) window.removeEventListener = originalRemove;
  });
});
