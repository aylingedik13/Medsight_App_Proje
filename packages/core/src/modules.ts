import { canPublish } from './platform.ts';
const low = (s: string) => s.toLocaleLowerCase('tr');

// Faz 05: Sigi güvenlik kapısı
const EMERGENCY = /(nefes (alam|almıyor)|göğüs ağrı|bilinci (yok|kapalı)|intihar|kalbi durdu|chest pain|not breathing|suicid)/;
export function sigiGate(question: string, sources: { doi: string }[]) {
  if (EMERGENCY.test(low(question))) return { type: 'emergency', text: 'Hemen 112 Acil’i arayın.' };
  if (!sources.length) return { type: 'no-source', text: 'Doğrulanmış kaynak bulamadım.' };
  return { type: 'answer', text: 'Eğitim amaçlıdır; tanı veya tedavi değildir.' };
}
// Faz 06: sahne ve özet
export const sceneFor = (topic: string) => ({ kalp: 'heart.glb', beyin: 'brain.glb' })[low(topic)] ?? null;
export const summarize = (pages: string[]) =>
  pages.flatMap((p, i) => p.split('\n').filter(l => l.startsWith('!')).map(l => ({ page: i + 1, spot: l.slice(1).trim() })));
// Faz 07: 2D-to-3D kabul kuralı
export const accept3d = (confidence: number, faces: number) => faces === 0 && confidence >= 0.8;
// Faz 08: akış
export function post(text: string) {
  if (!canPublish(text)) return null;
  return { text, likes: new Set<string>(), notice: 'Eğitim amaçlıdır.' };
}
// Faz 09: vaka grafiği doğrulama
export type CaseGraph = Record<string, string[]>;
export function validCase(g: CaseGraph, start: string) {
  const visit = (n: string, path: Set<string>): boolean =>
    n in g && !path.has(n) && g[n].every(m => visit(m, new Set([...path, n])));
  return visit(start, new Set());
}
// Faz 10: vardiya devri
export const handover = (items: { task: string; done: boolean }[]) =>
  items.filter(i => !i.done && canPublish(i.task)).map(i => i.task);
// Faz 11: radar
export type News = { url: string; title: string; deadline?: number; sponsored?: boolean };
export function radar(items: News[], seen: Set<string>, now: number) {
  return items.filter(n => {
    if (seen.has(n.url) || (n.deadline !== undefined && n.deadline < now)) return false;
    seen.add(n.url);
    return true;
  }).map(n => ({ ...n, title: n.sponsored ? `[Sponsorlu] ${n.title}` : n.title }));
}
// Faz 12: ilan ve whitelist
export const listingAllowed = (text: string) => !/(ilaç|reçete|şırınga|tıbbi atık|ruhsatsız|korsan|pdf)/.test(low(text));
export function storeAllowed(url: string, hosts: string[]) {
  try { const u = new URL(url); return u.protocol === 'https:' && hosts.includes(u.hostname); }
  catch { return false; }
}
// Faz 13: yayın kapısı
export const releaseReady = (c: { criticalBugs: number; legalApproved: boolean; restoreTested: boolean }) =>
  c.criticalBugs === 0 && c.legalApproved && c.restoreTested;
