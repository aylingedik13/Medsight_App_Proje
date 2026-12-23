import { describe, expect, it } from 'vitest';
import { canRunJob } from '../src/queue.ts';

describe('worker kuyruğu', () => {
  it('ücretsiz işi çalıştırır', () => {
    expect(canRunJob({ name: 'health', paid: false }, false)).toBe(true);
  });

  it('ücretli iş varsayılan olarak kapalıdır', () => {
    expect(canRunJob({ name: 'ocr', paid: true }, false)).toBe(false);
  });
});
