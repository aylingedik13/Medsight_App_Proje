import { describe, expect, it } from 'vitest';
import {
  frequentStaffToolsOpenWithinThreeTaps,
  isGuideExpired,
  resolvePronunciation,
  scanColleagueText,
  scanHandoverIdentity,
  seedStaffGuides,
  staffToolTapCount,
} from '../src/staff.ts';

describe('Faz 17 çalışan araçları', () => {
  it('süresi geçmiş rehberi işaretler', () => {
    const expired = seedStaffGuides.find((item) => item.id === 'guide-isolation-old');
    const current = seedStaffGuides.find((item) => item.id === 'guide-hand-hygiene');
    expect(expired).toBeDefined();
    expect(current).toBeDefined();
    expect(isGuideExpired(expired!.expiresAt, Date.parse('2026-12-26'))).toBe(true);
    expect(isGuideExpired(current!.expiresAt, Date.parse('2026-12-26'))).toBe(false);
  });

  it('devir notunda ad veya protokol görünce engeller', () => {
    expect(scanHandoverIdentity('Kontrol listesini tamamla').blocked).toBe(false);
    expect(scanHandoverIdentity('Hasta adı Ayşe Yılmaz').blocked).toBe(true);
    expect(scanHandoverIdentity('Hasta adı Ayşe Yılmaz').categories).toContain('name');
    expect(scanHandoverIdentity('Protokol 445566 kaydı').blocked).toBe(true);
    expect(scanHandoverIdentity('Protokol 445566 kaydı').categories).toContain('protocol');
  });

  it('meslektaş paylaşımında kişisel veriyi keser', () => {
    expect(scanColleagueText('Bu işlem sırası doğru mu?').blocked).toBe(false);
    expect(scanColleagueText('Hasta adı Mehmet, ne yapalım?').blocked).toBe(true);
  });

  it('desteklenmeyen dilde yazılı telaffuza döner', () => {
    expect(resolvePronunciation({ lang: 'tr-TR', speechAllowed: true, engineAvailable: true })).toEqual({
      mode: 'speech',
      reason: 'ok',
    });
    expect(resolvePronunciation({ lang: 'und', speechAllowed: true, engineAvailable: true })).toEqual({
      mode: 'text',
      reason: 'unsupported',
    });
    expect(resolvePronunciation({ lang: 'tr-TR', speechAllowed: false, engineAvailable: true })).toEqual({
      mode: 'text',
      reason: 'denied',
    });
  });

  it('sık işleri en çok üç dokunuşta açar', () => {
    expect(frequentStaffToolsOpenWithinThreeTaps()).toBe(true);
    expect(staffToolTapCount('guides', 'home')).toBe(1);
    expect(staffToolTapCount('handover', 'drawer')).toBe(2);
  });
});
