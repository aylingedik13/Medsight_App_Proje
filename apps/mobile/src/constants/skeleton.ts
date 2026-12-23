export const skeletonCopy = {
  appName: 'MEDSIGHT',
  skeletonTitle: 'Proje iskeleti hazır',
  skeletonBody: 'Bu ekran Faz 00 açılış kontrolüdür. Eğitim içeriği sonraki fazlarda gelir.',
  educationWarning: 'MEDSIGHT eğitim amaçlıdır; tanı veya tedavi koymaz.',
  themeLight: 'Aydınlık tema',
  themeDark: 'Karanlık tema',
  themeToggle: 'Temayı değiştir',
  fontScale: 'Yazı ölçeği',
} as const;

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
