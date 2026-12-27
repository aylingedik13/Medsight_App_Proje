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

export { skeletonTheme } from '@medsight/shared';

export type SkeletonThemeName = keyof typeof skeletonTheme;
