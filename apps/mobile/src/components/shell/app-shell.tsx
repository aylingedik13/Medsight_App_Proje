import { layoutMode, type MessageKey } from '@medsight/shared';
import { View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BottomNav } from '@/components/shell/bottom-nav';
import { DrawerMenu } from '@/components/shell/drawer-menu';
import { SidePanel } from '@/components/shell/side-panel';
import { TopBar } from '@/components/shell/top-bar';
import { HomeScreen } from '@/screens/home-screen';
import { PlaceholderScreen } from '@/screens/placeholder-screen';
import { ProfileScreen } from '@/screens/profile-screen';
import { SettingsScreen } from '@/screens/settings-screen';
import { StudyScreen } from '@/screens/study-screen';
import { UploadScreen } from '@/screens/upload-screen';
import { useAppStore } from '@/state/app-store';
import { useAppTheme } from '@/theme/use-app-theme';

const placeholderTitle: Record<string, MessageKey> = {
  discover: 'discover',
  catalogs: 'catalogs',
  articles: 'articles',
  cases: 'cases',
  myNotes: 'myNotes',
  opportunities: 'opportunities',
  news: 'news',
  profile: 'profile',
  settings: 'settings',
  sigi: 'sigi',
};

export function AppShell() {
  const { tokens } = useAppTheme();
  const { width } = useWindowDimensions();
  const route = useAppStore((state) => state.route);
  const mode = layoutMode(width);

  let body = <HomeScreen tokens={tokens} />;
  if (route === 'lectureNotes') body = <StudyScreen tokens={tokens} kind="notes" />;
  else if (route === 'lesson3d') body = <StudyScreen tokens={tokens} kind="scene" />;
  else if (route === 'profile') body = <ProfileScreen tokens={tokens} />;
  else if (route === 'settings') body = <SettingsScreen tokens={tokens} />;
  else if (route === 'myNotes') body = <UploadScreen tokens={tokens} />;
  else if (route !== 'home') {
    body = <PlaceholderScreen tokens={tokens} titleKey={placeholderTitle[route] ?? 'home'} />;
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: tokens.bg }}>
      <View style={{ flex: 1, flexDirection: mode === 'side-panel' ? 'row' : 'column' }}>
        {mode === 'side-panel' ? <SidePanel tokens={tokens} /> : null}
        <View style={{ flex: 1 }}>
          <TopBar tokens={tokens} />
          <View style={{ flex: 1 }}>{body}</View>
          {mode === 'bottom-nav' ? <BottomNav tokens={tokens} /> : null}
        </View>
      </View>
      <DrawerMenu tokens={tokens} />
    </SafeAreaView>
  );
}
