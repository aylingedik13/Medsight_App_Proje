import { type ThemeTokens } from '@medsight/shared';
import { Text } from 'react-native';

const glyphs = {
  menu: '☰',
  mail: '✉',
  home: '⌂',
  discover: '◎',
  sigi: '✦',
  notes: '▤',
  profile: '☺',
  catalogs: '▦',
  lectureNotes: '▤',
  lesson3d: '⬡',
  articles: '▥',
  cases: '▣',
  myNotes: '✎',
  opportunities: '☆',
  news: '☰',
  search: '⌕',
  back: '‹',
  check: '✓',
  clip: '📎',
  globe: '🌐',
  camera: '◉',
  plus: '+',
  send: '➤',
} as const;

export type GlyphName = keyof typeof glyphs;

export function Glyph({
  name,
  tokens,
  color,
}: {
  name: GlyphName;
  tokens: ThemeTokens;
  color?: string;
}) {
  return (
    <Text
      accessible={false}
      importantForAccessibility="no"
      style={{ color: color ?? tokens.text, fontSize: 18, lineHeight: 22, width: 22, textAlign: 'center' }}
    >
      {glyphs[name]}
    </Text>
  );
}
