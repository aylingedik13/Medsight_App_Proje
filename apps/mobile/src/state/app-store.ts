import {
  type AppRoute,
  type BottomTabId,
  type FeedChipId,
  type Locale,
  type StaffToolId,
  type ThemeName,
} from '@medsight/shared';
import { create } from 'zustand';

export type ScreenStatus = 'ready' | 'loading' | 'empty' | 'error' | 'offline';

type CustomDepartment = { id: string; labelTr: string; labelEn: string };

type AppState = {
  locale: Locale;
  themeOverride: ThemeName | null;
  onboardingComplete: boolean;
  onboardingStep: 'language' | 'department';
  selectedDepartments: string[];
  customDepartments: CustomDepartment[];
  drawerOpen: boolean;
  route: AppRoute;
  feedChip: FeedChipId;
  screenStatus: ScreenStatus;
  connection: 'online' | 'offline';
  sigiAdminUpload: boolean;
  anatomySceneId: string | null;
  anatomyQuery: string;
  staffTool: StaffToolId;
  authenticated: boolean;
  profile: {
    displayName: string;
    username: string;
    branch?: string;
    classYear?: number | null;
    declaredRole?: string;
    role?: string;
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
    } | null,
  ) => void;
  setLocale: (locale: Locale) => void;
  toggleLocale: () => void;
  setThemeOverride: (theme: ThemeName | null) => void;
  toggleTheme: (system: ThemeName) => void;
  setOnboardingStep: (step: 'language' | 'department') => void;
  toggleDepartment: (id: string) => void;
  setSelectedBranch: (id: string) => void;
  addCustomDepartment: (label: string) => void;
  completeOnboarding: () => void;
  setDrawerOpen: (open: boolean) => void;
  setRoute: (route: AppRoute) => void;
  setTab: (tab: BottomTabId) => void;
  setFeedChip: (chip: FeedChipId) => void;
  setScreenStatus: (status: ScreenStatus) => void;
  setConnection: (connection: 'online' | 'offline') => void;
  setSigiAdminUpload: (enabled: boolean) => void;
  setAnatomyScene: (sceneId: string | null, query?: string) => void;
  setStaffTool: (tool: StaffToolId) => void;
  openStaffTool: (tool: StaffToolId) => void;
};

export const useAppStore = create<AppState>((set, get) => ({
  locale: 'tr',
  themeOverride: null,
  onboardingComplete: false,
  onboardingStep: 'language',
  selectedDepartments: [],
  customDepartments: [],
  drawerOpen: false,
  route: 'home',
  feedChip: 'all',
  screenStatus: 'ready',
  connection: 'online',
  sigiAdminUpload: true,
  anatomySceneId: 'heart',
  anatomyQuery: 'kalp',
  staffTool: 'guides',
  authenticated: false,
  profile: null,
  setAuthenticated: (authenticated) => set({ authenticated }),
  setProfile: (profile) => set({ profile }),
  setLocale: (locale) => set({ locale }),
  toggleLocale: () => set({ locale: get().locale === 'tr' ? 'en' : 'tr' }),
  setThemeOverride: (themeOverride) => set({ themeOverride }),
  toggleTheme: (system) => {
    const current = get().themeOverride ?? system;
    set({ themeOverride: current === 'dark' ? 'light' : 'dark' });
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
  completeOnboarding: () => set({ onboardingComplete: true, drawerOpen: false, route: 'home' }),
  setDrawerOpen: (drawerOpen) => set({ drawerOpen }),
  setRoute: (route) => set({ route, drawerOpen: false }),
  setTab: (tab) => set({ route: tab, drawerOpen: false }),
  setFeedChip: (feedChip) => set({ feedChip }),
  setScreenStatus: (screenStatus) => set({ screenStatus }),
  setConnection: (connection) => set({ connection }),
  setSigiAdminUpload: (sigiAdminUpload) => set({ sigiAdminUpload }),
  setAnatomyScene: (anatomySceneId, anatomyQuery = '') => set({ anatomySceneId, anatomyQuery }),
  setStaffTool: (staffTool) => set({ staffTool }),
  openStaffTool: (staffTool) => set({ staffTool, route: 'staffTools', drawerOpen: false }),
}));
