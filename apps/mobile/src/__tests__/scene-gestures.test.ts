import {
  HEART_ZOOM_MAX,
  HEART_ZOOM_MIN,
  PAN_LIMIT,
  PLANT_ZOOM_MAX,
  PLANT_ZOOM_MIN,
  ROTATE_MAX_STEP,
  clampPan,
  clampZoom,
  createRafBatcher,
  stepRotation,
} from '../screens/scene-gestures';

describe('sahne jestleri', () => {
  it('yakınlaştırmayı sınırlar içinde tutar', () => {
    expect(clampZoom(0.1, PLANT_ZOOM_MIN, PLANT_ZOOM_MAX)).toBe(PLANT_ZOOM_MIN);
    expect(clampZoom(9, PLANT_ZOOM_MIN, PLANT_ZOOM_MAX)).toBe(PLANT_ZOOM_MAX);
    expect(clampZoom(0.2, HEART_ZOOM_MIN, HEART_ZOOM_MAX)).toBe(HEART_ZOOM_MIN);
    expect(clampZoom(8, HEART_ZOOM_MIN, HEART_ZOOM_MAX)).toBe(HEART_ZOOM_MAX);
  });

  it('kaydırmayı ekran sınırında tutar', () => {
    expect(clampPan(200, -200)).toEqual({ x: PAN_LIMIT, y: -PAN_LIMIT });
    expect(clampPan(12.34, -8.88)).toEqual({ x: 12.3, y: -8.9 });
  });

  it('dönüş adımını yavaşlatır ve fırlamayı keser', () => {
    expect(stepRotation(0, 10)).toBeCloseTo(0.04);
    expect(stepRotation(1, 1000)).toBeCloseTo(1 + ROTATE_MAX_STEP);
    expect(stepRotation(1, -1000)).toBeCloseTo(1 - ROTATE_MAX_STEP);
  });

  it('yakınlaştırma olaylarını tek karede birleştirir', () => {
    const applied: number[] = [];
    const batch = createRafBatcher<number>((value) => applied.push(value));
    batch.push(1.1);
    batch.push(1.2);
    batch.flush();
    expect(applied).toEqual([1.2]);
  });
});
