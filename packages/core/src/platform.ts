import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
const DAY = 86_400_000;
const low = (s: string) => s.toLocaleLowerCase('tr');

// Faz 00: ortam
export function checkEnv(env: Record<string, string | undefined>) {
  const missing = ['DATABASE_URL', 'REDIS_URL'].filter(k => !env[k]);
  if (missing.length) throw new Error('Eksik ortam değişkeni: ' + missing.join(', '));
}
// Faz 01: tema, i18n, yerleşim
export const theme = { light: { bg: '#F8FAFC', text: '#0A192F' }, dark: { bg: '#0A192F', text: '#F8FAFC' } };
const dict: Record<string, Record<string, string>> = { tr: { save: 'Kaydet' }, en: { save: 'Save' } };
export const t = (lang: string, key: string) => dict[lang]?.[key] ?? dict.en[key] ?? key;
export const layout = (width: number) => (width >= 900 ? 'side-panel' : 'bottom-nav');
// Faz 02: kullanıcı adı ve silme
export function claimUsername(taken: Set<string>, raw: string) {
  if (!/^[A-Za-z0-9_]{3,20}$/.test(raw)) return false;
  const name = raw.toLowerCase();
  if (['admin', 'sigi', 'medsight'].includes(name) || taken.has(name)) return false;
  taken.add(name);
  return true;
}
export const deletionDue = (requestedAt: number, now: number) => now - requestedAt >= 30 * DAY;
// Faz 03: mahremiyet, kota, denetim kaydı
const PII = [/\b\d{11}\b/, /(\+90|\b0)?[ -]?5\d{2}[ -]?\d{3}[ -]?\d{2}[ -]?\d{2}\b/, /(protokol|hasta adı|tc kimlik)/];
export function canPublish(text: string, image?: { ocr: string; faces: number } | 'failed') {
  if (image === 'failed') return false;
  const all = low(text + ' ' + (image?.ocr ?? ''));
  return !(image && image.faces > 0) && !PII.some(r => r.test(all));
}
export function quota(limit: number) {
  const used = new Map<string, number>();
  return (user: string) => {
    const n = used.get(user) ?? 0;
    if (n >= limit) return false;
    used.set(user, n + 1);
    return true;
  };
}
export function auditLog() {
  const rows: Readonly<{ at: number; actor: string; action: string }>[] = [];
  return {
    add: (actor: string, action: string) => { rows.push(Object.freeze({ at: Date.now(), actor, action })); },
    all: () => [...rows],
  };
}
// Faz 04: şifreli not
export function seal(key: Buffer, note: string) {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([c.update(note, 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), data]);
}
export function open(key: Buffer, box: Buffer) {
  const d = createDecipheriv('aes-256-gcm', key, box.subarray(0, 12), { authTagLength: 16 });
  d.setAuthTag(box.subarray(12, 28));
  return Buffer.concat([d.update(box.subarray(28)), d.final()]).toString('utf8');
}
