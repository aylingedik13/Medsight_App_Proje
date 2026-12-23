export const skeletonTheme = {
  light: {
    bg: '#F8FAFC',
    text: '#0A192F',
    muted: '#334155',
    warningBg: '#FEF3C7',
    warningText: '#0A192F',
    border: '#CBD5E1',
    buttonBg: '#0A192F',
    buttonText: '#F8FAFC',
  },
  dark: {
    bg: '#0A192F',
    text: '#F8FAFC',
    muted: '#CBD5E1',
    warningBg: '#112240',
    warningText: '#F8FAFC',
    border: '#334155',
    buttonBg: '#F8FAFC',
    buttonText: '#0A192F',
  },
} as const;

export type SkeletonThemeName = keyof typeof skeletonTheme;
