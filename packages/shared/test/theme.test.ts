import { describe, expect, it } from 'vitest';
import { MIN_TEXT_CONTRAST, contrastRatio } from '../src/contrast.ts';
import { layoutMode, usesSplitStudyLayout } from '../src/layout.ts';
import { resolveLocale, t } from '../src/i18n.ts';
import { drawerItemIds } from '../src/nav.ts';
import { themeTokens } from '../src/theme.ts';
import { filterDepartments } from '../src/departments.ts';

const textPairs: Array<[keyof typeof themeTokens.light, keyof typeof themeTokens.light]> = [
  ['text', 'bg'],
  ['text', 'surface'],
  ['muted', 'bg'],
  ['accent', 'bg'],
  ['accentText', 'accent'],
  ['accentFillText', 'accentFill'],
  ['selectedText', 'selectedBg'],
  ['badgeText', 'badgeBg'],
  ['bubbleText', 'bubbleBg'],
  ['chipText', 'chipBg'],
  ['chipSelectedText', 'chipSelectedBg'],
  ['outlineText', 'bg'],
  ['outlineText', 'surface'],
  ['muted', 'surface'],
  ['danger', 'bg'],
  ['dangerFillText', 'dangerFill'],
  ['qrFg', 'qrBg'],
  ['warningText', 'warningBg'],
  ['criticalText', 'criticalBg'],
  ['infoText', 'infoBg'],
  ['overlayText', 'overlay'],
  ['sensitiveText', 'sensitiveBg'],
];

describe('tema kontrastı', () => {
  it('iki temada metin çiftleri 4.5:1 sağlar', () => {
    for (const name of ['light', 'dark'] as const) {
      const theme = themeTokens[name];
      for (const [fg, bg] of textPairs) {
        expect(contrastRatio(theme[fg], theme[bg]), `${name} ${fg}/${bg}`).toBeGreaterThanOrEqual(
          MIN_TEXT_CONTRAST,
        );
      }
    }
  });
});

describe('yerleşim', () => {
  it('genişliğe göre alt gezinme veya yan panel seçer', () => {
    expect(layoutMode(320)).toBe('bottom-nav');
    expect(layoutMode(899)).toBe('bottom-nav');
    expect(layoutMode(900)).toBe('side-panel');
  });

  it('tablet genişliğinde not ve 3D yan yana olur', () => {
    expect(usesSplitStudyLayout(390)).toBe(false);
    expect(usesSplitStudyLayout(768)).toBe(true);
  });
});

describe('i18n', () => {
  it('bilinmeyen dili İngilizceye düşürür', () => {
    expect(resolveLocale('de')).toBe('en');
    expect(t('de', 'follow')).toBe('Follow');
    expect(t('tr', 'follow')).toBe('Takip et');
    expect(t('tr', 'themeSystem')).toBe('Sistemi izle');
    expect(t('en', 'authWrongOtp')).toBe('Verification code is incorrect');
  });
});

describe('çekmece maddeleri', () => {
  it('faz listesi ile görsel menü birleşimini içerir', () => {
    expect(drawerItemIds).toEqual([
      'catalogs',
      'lectureNotes',
      'lesson3d',
      'articles',
      'cases',
      'staffTools',
      'myNotes',
      'opportunities',
      'market',
      'news',
    ]);
  });
});

describe('bölüm arama', () => {
  it('iki yıllık programları ve özel eklemeyi bulur', () => {
    const extras = [{ id: 'custom-odyoloji', labelTr: 'Odyoloji', labelEn: 'Odyoloji' }];
    const result = filterDepartments('anestezi', extras);
    expect(result.onlisans.map((item) => item.id)).toEqual(['anesthesia']);
    expect(filterDepartments('odyo', extras).extras).toHaveLength(1);
  });
});
