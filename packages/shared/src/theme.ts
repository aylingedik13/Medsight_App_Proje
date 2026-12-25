export const themeTokens = {
  light: {
    bg: '#F8FAFC',
    surface: '#FFFFFF',
    surfaceMuted: '#F1F5F9',
    text: '#0A192F',
    muted: '#334155',
    border: '#CBD5E1',
    accent: '#0F5E55',
    accentText: '#FFFFFF',
    accentSoft: '#D7EBE8',
    selectedBg: '#D7EBE8',
    selectedText: '#0A192F',
    chipBg: '#FFFFFF',
    chipText: '#0A192F',
    chipSelectedBg: '#0A192F',
    chipSelectedText: '#FFFFFF',
    warningBg: '#FEF3C7',
    warningText: '#0A192F',
    danger: '#9F1239',
    overlay: '#0A192F',
    navBg: '#FFFFFF',
    cardMedia: '#0A192F',
    sensitiveBg: '#3F1D2E',
    sensitiveText: '#F8FAFC',
  },
  dark: {
    bg: '#0A192F',
    surface: '#112240',
    surfaceMuted: '#163056',
    text: '#F8FAFC',
    muted: '#CBD5E1',
    border: '#334155',
    accent: '#5EEAD4',
    accentText: '#0A192F',
    accentSoft: '#134E4A',
    selectedBg: '#134E4A',
    selectedText: '#F8FAFC',
    chipBg: '#112240',
    chipText: '#F8FAFC',
    chipSelectedBg: '#5EEAD4',
    chipSelectedText: '#0A192F',
    warningBg: '#112240',
    warningText: '#F8FAFC',
    danger: '#FDA4AF',
    overlay: '#020617',
    navBg: '#0A192F',
    cardMedia: '#112240',
    sensitiveBg: '#3F1D2E',
    sensitiveText: '#F8FAFC',
  },
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  pill: 999,
} as const;

export const typography = {
  family: 'IBMPlexSans',
  size: {
    xs: 12,
    sm: 14,
    md: 16,
    lg: 20,
    xl: 28,
  },
  lineHeight: {
    xs: 16,
    sm: 20,
    md: 24,
    lg: 28,
    xl: 36,
  },
} as const;

export const touchTarget = 44;
export const WIDE_BREAKPOINT = 900;
export const TABLET_SPLIT_BREAKPOINT = 768;

export type ThemeName = keyof typeof themeTokens;
export type ThemeTokens = (typeof themeTokens)[ThemeName];

/** Faz 00 uyumluluğu */
export const skeletonTheme = {
  light: {
    bg: themeTokens.light.bg,
    text: themeTokens.light.text,
    muted: themeTokens.light.muted,
    warningBg: themeTokens.light.warningBg,
    warningText: themeTokens.light.warningText,
    border: themeTokens.light.border,
    buttonBg: themeTokens.light.text,
    buttonText: themeTokens.light.bg,
  },
  dark: {
    bg: themeTokens.dark.bg,
    text: themeTokens.dark.text,
    muted: themeTokens.dark.muted,
    warningBg: themeTokens.dark.warningBg,
    warningText: themeTokens.dark.warningText,
    border: themeTokens.dark.border,
    buttonBg: themeTokens.dark.text,
    buttonText: themeTokens.dark.bg,
  },
} as const;

export type SkeletonThemeName = keyof typeof skeletonTheme;
