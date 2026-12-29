import {
  type AppRoute,
  type BottomTabId,
  type FeedChipId,
  type Locale,
  type StaffToolId,
  type ThemeName,
} from '@medsight/shared';
import { create } from 'zustand';

import { applyLayoutDirection } from '@/i18n/apply-layout-direction';
import { writePreferences, type FontScalePreference, type ThemePreference } from '@/state/preferences';

export type ScreenStatus = 'ready' | 'loading' | 'empty' | 'error' | 'offline';

type CustomDepartment = { id: string; labelTr: string; labelEn: string };

type AppState = {
  locale: Locale;
  themeOverride: ThemeName | null;
  themePreference: ThemePreference;
  fontScale: FontScalePreference;
  sigiReplyLocale: Locale;
  quietHours: boolean;
  onboardingComplete: boolean;
  onboardingStep: 'language' | 'department';
  selectedDepartments: string[];
  customDepartments: CustomDepartment[];
  drawerOpen: boolean;
  route: AppRoute;
  feedChip: FeedChipId;
  screenStatus: ScreenStatus;
  connection: 'online' | 'offline';
  statusBanner: 'none' | 'offline' | 'vault' | 'sync' | 'session';
  sigiAdminUpload: boolean;
  anatomySceneId: string | null;
  anatomyQuery: string;
  staffTool: StaffToolId;
  radarFocusItemId: string | null;
  messageThreadId: string | null;
  messagePane: 'list' | 'requests' | 'restricted' | 'blocked' | 'thread' | 'compose';
  plantCellNoteId: string | null;
  routeStack: AppRoute[];
  detailBack: (() => boolean) | null;
  authenticated: boolean;
  profile: {
    displayName: string;
    username: string;
    branch?: string;
    classYear?: number | null;
    declaredRole?: string;
    role?: string;
    academicApproved?: boolean;
  } | null;
  setAuthenticated: (authenticated: boolean) => void;
  setProfile: (
    profile: {
      displayName: string;
      username: string;
      branch?: string;
      classYear?: number | null;
      declaredRole?: string;
      role?: string;
      academicApproved?: boolean;
    } | null,
  ) => void;
  setLocale: (locale: Locale) => void;
  toggleLocale: () => void;
  setThemeOverride: (theme: ThemeName | null) => void;
  setThemePreference: (theme: ThemePreference) => void;
  setFontScale: (fontScale: FontScalePreference) => void;
  setSigiReplyLocale: (locale: Locale) => void;
  setQuietHours: (quietHours: boolean) => void;
  hydratePreferences: (value: {
    locale: Locale;
    themePreference: ThemePreference;
    fontScale: FontScalePreference;
    sigiReplyLocale: Locale;
    quietHours: boolean;
  }) => void;
  toggleTheme: (system: ThemeName) => void;
  setOnboardingStep: (step: 'language' | 'department') => void;
  toggleDepartment: (id: string) => void;
  setSelectedBranch: (id: string) => void;
  addCustomDepartment: (label: string) => void;
  completeOnboarding: () => void;
  setDrawerOpen: (open: boolean) => void;
  setRoute: (route: AppRoute) => void;
  goBack: () => boolean;
  setDetailBack: (handler: (() => boolean) | null) => void;
  setTab: (tab: BottomTabId) => void;
  setFeedChip: (chip: FeedChipId) => void;
  setScreenStatus: (status: ScreenStatus) => void;
  setConnection: (connection: 'online' | 'offline') => void;
  setStatusBanner: (statusBanner: 'none' | 'offline' | 'vault' | 'sync' | 'session') => void;
  setSigiAdminUpload: (enabled: boolean) => void;
  setAnatomyScene: (sceneId: string | null, query?: string) => void;
  setStaffTool: (tool: StaffToolId) => void;
  openStaffTool: (tool: StaffToolId) => void;
  openRadarTarget: (route: 'news' | 'opportunities', itemId: string) => void;
  openMessages: (
    pane?: 'list' | 'requests' | 'restricted' | 'blocked' | 'thread' | 'compose',
    threadId?: string | null,
  ) => void;
  openPlantCell: (noteId?: string | null) => void;
};

export const useAppStore = create<AppState>((set, get) => ({
  locale: 'tr',
  themeOverride: null,
  themePreference: 'system',
  fontScale: 1,
  sigiReplyLocale: 'tr',
  quietHours: false,
  onboardingComplete: false,
  onboardingStep: 'department',
  selectedDepartments: [],
  customDepartments: [],
  drawerOpen: false,
  route: 'home',
  feedChip: 'all',
  screenStatus: 'ready',
  connection: 'online',
  statusBanner: 'none',
  sigiAdminUpload: true,
  anatomySceneId: 'heart',
  anatomyQuery: 'kalp',
  staffTool: 'guides',
  radarFocusItemId: null,
  messageThreadId: null,
  messagePane: 'list',
  plantCellNoteId: null,
  routeStack: [],
  detailBack: null,
  authenticated: false,
  profile: null,
  setAuthenticated: (authenticated) => set({ authenticated }),
  setProfile: (profile) => set({ profile }),
  setLocale: (locale) => {
    set({ locale, sigiReplyLocale: locale });
    applyLayoutDirection(locale);
    persist(get());
  },
  toggleLocale: () => {
    const locale = get().locale === 'tr' ? 'en' : 'tr';
    set({ locale, sigiReplyLocale: locale });
    applyLayoutDirection(locale);
    persist(get());
  },
  setThemeOverride: (themeOverride) => {
    set({ themeOverride, themePreference: themeOverride ?? 'system' });
    persist(get());
  },
  setThemePreference: (themePreference) => {
    set({
      themePreference,
      themeOverride: themePreference === 'system' ? null : themePreference,
    });
    persist(get());
  },
  setFontScale: (fontScale) => {
    set({ fontScale });
    persist(get());
  },
  setSigiReplyLocale: (sigiReplyLocale) => {
    set({ sigiReplyLocale });
    persist(get());
  },
  setQuietHours: (quietHours) => {
    set({ quietHours });
    persist(get());
  },
  hydratePreferences: (value) => {
    applyLayoutDirection(value.locale);
    set({
      locale: value.locale,
      themePreference: value.themePreference,
      themeOverride: value.themePreference === 'system' ? null : value.themePreference,
      fontScale: value.fontScale,
      sigiReplyLocale: value.sigiReplyLocale,
      quietHours: value.quietHours,
    });
  },
  toggleTheme: (system) => {
    const current = get().themeOverride ?? system;
    const next = current === 'dark' ? 'light' : 'dark';
    set({ themeOverride: next, themePreference: next });
    persist(get());
  },
  setOnboardingStep: (onboardingStep) => set({ onboardingStep }),
  toggleDepartment: (id) => {
    const selected = get().selectedDepartments;
    set({
      selectedDepartments: selected.includes(id)
        ? selected.filter((item) => item !== id)
        : [...selected, id],
    });
  },
  setSelectedBranch: (id) => set({ selectedDepartments: [id] }),
  addCustomDepartment: (label) => {
    const trimmed = label.trim();
    if (!trimmed) return;
    const id = `custom-${trimmed.toLocaleLowerCase('tr').replace(/\s+/g, '-')}`;
    const exists = get().customDepartments.some((item) => item.id === id);
    if (exists) {
      if (!get().selectedDepartments.includes(id)) {
        set({ selectedDepartments: [...get().selectedDepartments, id] });
      }
      return;
    }
    set({
      customDepartments: [...get().customDepartments, { id, labelTr: trimmed, labelEn: trimmed }],
      selectedDepartments: [...get().selectedDepartments, id],
    });
  },
  completeOnboarding: () => set({ onboardingComplete: true, drawerOpen: false, route: 'home', routeStack: [] }),
  setDrawerOpen: (drawerOpen) => set({ drawerOpen }),
  setRoute: (route) => {
    const current = get().route;
    if (current === route) {
      set({ drawerOpen: false });
      return;
    }
    set({ route, drawerOpen: false, routeStack: [...get().routeStack, current], detailBack: null });
  },
  setDetailBack: (detailBack) => set({ detailBack }),
  goBack: () => {
    const { route, routeStack, detailBack } = get();
    if (detailBack?.()) return true;
    if (route === 'home' && routeStack.length === 0) return false;
    const previous = routeStack[routeStack.length - 1] ?? 'home';
    set({
      route: previous,
      routeStack: routeStack.slice(0, -1),
      drawerOpen: false,
      detailBack: null,
    });
    return true;
  },
  setTab: (tab) => {
    const current = get().route;
    if (current === tab) {
      set({ drawerOpen: false });
      return;
    }
    set({ route: tab, drawerOpen: false, routeStack: [...get().routeStack, current], detailBack: null });
  },
  setFeedChip: (feedChip) => set({ feedChip }),
  setScreenStatus: (screenStatus) => set({ screenStatus }),
  setConnection: (connection) => set({ connection }),
  setStatusBanner: (statusBanner) => set({ statusBanner }),
  setSigiAdminUpload: (sigiAdminUpload) => set({ sigiAdminUpload }),
  setAnatomyScene: (anatomySceneId, anatomyQuery = '') => set({ anatomySceneId, anatomyQuery }),
  setStaffTool: (staffTool) => set({ staffTool }),
  openStaffTool: (staffTool) => {
    const current = get().route;
    set({
      staffTool,
      route: 'staffTools',
      drawerOpen: false,
      routeStack: current === 'staffTools' ? get().routeStack : [...get().routeStack, current],
      detailBack: null,
    });
  },
  openRadarTarget: (route, itemId) => {
    const current = get().route;
    set({
      route,
      radarFocusItemId: itemId,
      drawerOpen: false,
      routeStack: current === route ? get().routeStack : [...get().routeStack, current],
      detailBack: null,
    });
  },
  openMessages: (pane = 'list', threadId = null) => {
    const current = get().route;
    set({
      route: 'messages',
      messagePane: pane,
      messageThreadId: threadId,
      drawerOpen: false,
      routeStack: current === 'messages' ? get().routeStack : [...get().routeStack, current],
      detailBack: null,
    });
  },
  openPlantCell: (noteId = null) => {
    const current = get().route;
    set({
      route: 'plantCell',
      plantCellNoteId: noteId,
      drawerOpen: false,
      routeStack: current === 'plantCell' ? get().routeStack : [...get().routeStack, current],
      detailBack: null,
    });
  },
}));

function persist(state: AppState): void {
  void writePreferences({
    locale: state.locale,
    themePreference: state.themePreference,
    fontScale: state.fontScale,
    sigiReplyLocale: state.sigiReplyLocale,
    quietHours: state.quietHours,
  });
}
