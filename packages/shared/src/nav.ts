export const drawerGroups = [
  {
    id: 'learn',
    titleKey: 'groupLearn',
    items: ['catalogs', 'lectureNotes', 'lesson3d', 'articles'],
  },
  {
    id: 'practice',
    titleKey: 'groupPractice',
    items: ['cases', 'staffTools'],
  },
  {
    id: 'personal',
    titleKey: 'groupPersonal',
    items: ['myNotes', 'opportunities', 'market'],
  },
  {
    id: 'current',
    titleKey: 'groupCurrent',
    items: ['news'],
  },
] as const;

export const drawerItemIds = [
  'catalogs',
  'lectureNotes',
  'lesson3d',
  'articles',
  'cases',
  'staffTools',
  'myNotes',
  'opportunities',
  'market',
  'news',
] as const;

export const bottomTabs = ['home', 'discover', 'sigi', 'myNotes', 'profile'] as const;

export const feedChips = ['all', 'following', 'case', 'animation', 'article'] as const;

export type DrawerItemId = (typeof drawerItemIds)[number];
export type BottomTabId = (typeof bottomTabs)[number];
export type FeedChipId = (typeof feedChips)[number];
export type AppRoute =
  | 'home'
  | 'discover'
  | 'sigi'
  | 'myNotes'
  | 'profile'
  | 'settings'
  | 'pool'
  | 'billing'
  | 'legal'
  | 'scanReview'
  | 'messages'
  | 'dmReview'
  | 'plantCell'
  | DrawerItemId;
