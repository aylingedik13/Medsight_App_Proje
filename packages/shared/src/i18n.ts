const dictionaries = {
  tr: {
    appName: 'MEDSIGHT',
    skeletonTitle: 'Proje iskeleti hazır',
    skeletonBody: 'Bu ekran Faz 00 açılış kontrolüdür. Eğitim içeriği sonraki fazlarda gelir.',
    educationWarning: 'MEDSIGHT eğitim amaçlıdır; tanı veya tedavi koymaz.',
    themeLight: 'Aydınlık tema',
    themeDark: 'Karanlık tema',
    themeToggle: 'Temayı değiştir',
    fontScale: 'Yazı ölçeği',
    healthOk: 'API sağlıklı',
    healthDown: 'API yanıt vermiyor',
  },
  en: {
    appName: 'MEDSIGHT',
    skeletonTitle: 'Project skeleton is ready',
    skeletonBody: 'This screen is the Phase 00 launch check. Learning content comes in later phases.',
    educationWarning: 'MEDSIGHT is for education; it does not diagnose or treat.',
    themeLight: 'Light theme',
    themeDark: 'Dark theme',
    themeToggle: 'Toggle theme',
    fontScale: 'Font scale',
    healthOk: 'API is healthy',
    healthDown: 'API is not responding',
  },
} as const;

export type Locale = keyof typeof dictionaries;
export type MessageKey = keyof typeof dictionaries.tr;

export function t(locale: string, key: MessageKey): string {
  if (locale === 'tr' || locale === 'en') {
    return dictionaries[locale][key];
  }
  return dictionaries.en[key];
}
