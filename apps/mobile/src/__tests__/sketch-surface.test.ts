import { clampSketchPoint, fitSketchSurface, lockSketchSurface, sketchPointFromEvent } from '../screens/sketch-surface';

describe('çizim yüzeyi', () => {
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
    listeners.get('pointerdown')?.({ preventDefault });
    listeners.get('selectstart')?.({ preventDefault });
    expect(preventDefault).toHaveBeenCalledTimes(2);
    unlock();
    expect(listeners.size).toBe(0);
  });
});
