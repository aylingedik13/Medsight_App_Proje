import { TABLET_SPLIT_BREAKPOINT, WIDE_BREAKPOINT } from './theme.ts';

export type LayoutMode = 'bottom-nav' | 'side-panel';

export function layoutMode(width: number): LayoutMode {
  return width >= WIDE_BREAKPOINT ? 'side-panel' : 'bottom-nav';
}

export function usesSplitStudyLayout(width: number): boolean {
  return width >= TABLET_SPLIT_BREAKPOINT;
}
