import { describe, expect, it } from 'vitest';
import {
  RELIEF_APPROX_LABEL_TR,
  RELIEF_CONFIDENCE_MIN,
  RELIEF_JOB_COST_USD,
  RELIEF_JOB_MAX_USD,
  buildReliefScene,
  canPresentRelief,
  estimateReliefConfidence,
  inspectReliefInput,
  reliefApproxLabel,
} from '../src/index.ts';

function variedJpeg(): string {
  const bytes = new Uint8Array(512);
  bytes[0] = 0xff;
  bytes[1] = 0xd8;
  bytes[2] = 0xff;
  bytes[3] = 0xc0;
  bytes[4] = 0x00;
  bytes[5] = 0x0b;
  bytes[6] = 0x08;
  bytes[7] = 0x02;
  bytes[8] = 0x58;
  bytes[9] = 0x03;
  bytes[10] = 0x20;
  for (let i = 11; i < bytes.length; i += 1) {
    bytes[i] = i % 256;
  }
  return Buffer.from(bytes).toString('base64');
}

function flatJpeg(): string {
  const bytes = new Uint8Array(512);
  bytes.fill(0x80);
  bytes[0] = 0xff;
  bytes[1] = 0xd8;
  bytes[2] = 0xff;
  return Buffer.from(bytes).toString('base64');
}

describe('relief 2D-to-3D rules', () => {
  it('yaklaşık etiketi anatomik referans saymaz', () => {
    expect(reliefApproxLabel('tr')).toBe(RELIEF_APPROX_LABEL_TR);
    const inspected = inspectReliefInput({
      filename: 'tahta.jpg',
      mime: 'image/jpeg',
      contentBase64: variedJpeg(),
    });
    expect(inspected.ok).toBe(true);
    if (!inspected.ok) return;
    const scene = buildReliefScene(inspected);
    expect(scene.anatomicalReference).toBe(false);
    expect(scene.labelTr).toBe('Yaklaşık görselleştirme');
    expect(scene.ratio).toBeGreaterThan(0);
    expect(scene.grid).toHaveLength(8);
  });

  it('düşük güvende sonucu sunmaz', () => {
    const inspected = inspectReliefInput({
      filename: 'duz.jpg',
      mime: 'image/jpeg',
      contentBase64: flatJpeg(),
    });
    expect(inspected.ok).toBe(true);
    if (!inspected.ok) return;
    expect(inspected.confidence).toBeLessThan(RELIEF_CONFIDENCE_MIN);
    expect(canPresentRelief(inspected.confidence, 0)).toBe(false);
    expect(canPresentRelief(0.91, 1)).toBe(false);
    expect(canPresentRelief(0.91, 0)).toBe(true);
  });

  it('iş başı maliyet tavanını aşmaz', () => {
    expect(RELIEF_JOB_COST_USD).toBeLessThanOrEqual(RELIEF_JOB_MAX_USD);
    expect(estimateReliefConfidence(new Uint8Array([1, 2, 3]))).toBeLessThan(RELIEF_CONFIDENCE_MIN);
  });
});
