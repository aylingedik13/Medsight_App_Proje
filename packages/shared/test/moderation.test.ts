import { describe, expect, it } from 'vitest';
import { scanModeration } from '../src/moderation.ts';

describe('içerik engeli', () => {
  it('küfür ve argoyu yakalar', () => {
    expect(scanModeration('bu aptalherif yine geldi').blocked).toBe(true);
    expect(scanModeration('siktir').categories).toContain('profanity');
  });

  it('yazım oyunlarını yakalar', () => {
    expect(scanModeration('s i k t i r').blocked).toBe(true);
    expect(scanModeration('s1kt1r').blocked).toBe(true);
    expect(scanModeration('ş1ktır').blocked).toBe(true);
  });

  it('şiddet ve müstehcen içeriği yakalar', () => {
    expect(scanModeration('onu öldür dedi').categories).toContain('violence');
    expect(scanModeration('ciplak foto').categories).toContain('explicit');
  });

  it('eğitim metnini geçirir', () => {
    expect(scanModeration('Kalp siklusu ve dolaşım fizyolojisi').blocked).toBe(false);
  });
});
