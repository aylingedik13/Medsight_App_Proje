export const piiCategories = ['tckn', 'phone', 'protocol', 'face', 'ocr_failed', 'uncertain'] as const;
export type PiiCategory = (typeof piiCategories)[number];

export type PiiFinding = {
  category: PiiCategory;
};

const phonePattern =
  /(?:\+90|0090|0)?[\s.\-()]*5\d{2}[\s.\-()]*\d{3}[\s.\-()]*\d{2}[\s.\-()]*\d{2}\b/;
const protocolPattern =
  /(protokol|protocol|hasta\s*(no|adı|adi|numara)|dosya\s*no|tc\s*kimlik|tckn)[^\n]{0,24}\d{3,}/i;

export function digitsOnly(value: string): string {
  return value.replace(/\D/g, '');
}

export function isValidTckn(raw: string): boolean {
  const digits = digitsOnly(raw);
  if (!/^[1-9]\d{10}$/.test(digits)) {
    return false;
  }
  const d = digits.split('').map((item) => Number(item));
  const odd = (d[0] ?? 0) + (d[2] ?? 0) + (d[4] ?? 0) + (d[6] ?? 0) + (d[8] ?? 0);
  const even = (d[1] ?? 0) + (d[3] ?? 0) + (d[5] ?? 0) + (d[7] ?? 0);
  const tenth = (((odd * 7 - even) % 10) + 10) % 10;
  const eleventh = d.slice(0, 10).reduce((sum, item) => sum + item, 0) % 10;
  return d[9] === tenth && d[10] === eleventh;
}

export function findTcknCandidates(text: string): string[] {
  const matches = text.match(/\b[1-9]\d{10}\b/g) ?? [];
  const spaced = text.match(/\b[1-9](?:[\s.\-]?\d){10}\b/g) ?? [];
  return [...matches, ...spaced.map((item) => digitsOnly(item))].filter(
    (item, index, all) => item.length === 11 && all.indexOf(item) === index,
  );
}

export function scanTextForPii(text: string): PiiFinding[] {
  const findings: PiiFinding[] = [];
  const candidates = findTcknCandidates(text);
  if (candidates.some((item) => isValidTckn(item) || /^[1-9]\d{10}$/.test(item))) {
    findings.push({ category: 'tckn' });
  }
  if (phonePattern.test(text)) {
    findings.push({ category: 'phone' });
  }
  if (protocolPattern.test(text)) {
    findings.push({ category: 'protocol' });
  }
  return findings;
}

export function piiScanFailedClosed(input: {
  text: string;
  ocrText?: string;
  ocrFailed?: boolean;
  faces?: number | 'failed' | 'uncertain';
}): { blocked: boolean; categories: PiiCategory[] } {
  const categories = new Set<PiiCategory>();
  if (input.ocrFailed) {
    categories.add('ocr_failed');
  }
  if (input.faces === 'failed' || input.faces === 'uncertain') {
    categories.add('uncertain');
  }
  if (typeof input.faces === 'number' && input.faces > 0) {
    categories.add('face');
  }
  for (const finding of scanTextForPii(`${input.text}\n${input.ocrText ?? ''}`)) {
    categories.add(finding.category);
  }
  return { blocked: categories.size > 0, categories: [...categories] };
}
