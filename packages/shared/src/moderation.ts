export const moderationCategories = ['profanity', 'slang', 'violence', 'explicit'] as const;
export type ModerationCategory = (typeof moderationCategories)[number];

const lists: Record<ModerationCategory, readonly string[]> = {
  profanity: ['amk', 'aq', 'siktir', 'orospu', 'piç', 'pic', 'yarrak', 'göt', 'gotveren'],
  slang: ['salak', 'gerizekali', 'gerizekalı', 'aptalherif', 'kahpe'],
  violence: ['oldur', 'öldür', 'gebert', 'katlet', 'bombala', 'silahla'],
  explicit: ['porn', 'seks', 'sikiş', 'sikis', 'ciplak', 'çıplak', 'nude'],
};

const leetMap: Record<string, string> = {
  '0': 'o',
  '1': 'i',
  '3': 'e',
  '4': 'a',
  '5': 's',
  '@': 'a',
  $: 's',
  '!': 'i',
};

export function normalizeModerationText(raw: string): string {
  return raw
    .toLocaleLowerCase('tr')
    .replace(/[çÇ]/g, 'c')
    .replace(/[ğĞ]/g, 'g')
    .replace(/[ıİi]/g, 'i')
    .replace(/[öÖ]/g, 'o')
    .replace(/[şŞ]/g, 's')
    .replace(/[üÜ]/g, 'u')
    .split('')
    .map((char) => leetMap[char] ?? char)
    .join('');
}

function collapse(raw: string): string {
  return normalizeModerationText(raw).replace(/[^a-z0-9]/g, '');
}

function tokens(raw: string): string[] {
  return normalizeModerationText(raw)
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

function joinedSingles(parts: string[]): string[] {
  const joined: string[] = [];
  let run = '';
  for (const part of parts) {
    if (part.length === 1) {
      run += part;
      continue;
    }
    if (run.length >= 3) {
      joined.push(run);
    }
    run = '';
  }
  if (run.length >= 3) {
    joined.push(run);
  }
  return joined;
}

export function scanModeration(text: string): { blocked: boolean; categories: ModerationCategory[] } {
  const categories = new Set<ModerationCategory>();
  const parts = tokens(text);
  const collapsed = collapse(text);
  const singles = joinedSingles(parts);
  const haystacks = new Set([...parts, collapsed, ...singles]);

  for (const category of moderationCategories) {
    for (const term of lists[category]) {
      const needle = collapse(term);
      if (!needle) continue;
      for (const hay of haystacks) {
        if (hay === needle || (needle.length >= 4 && hay.includes(needle))) {
          categories.add(category);
        }
      }
    }
  }

  return { blocked: categories.size > 0, categories: [...categories] };
}
