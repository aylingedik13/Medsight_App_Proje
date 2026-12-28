import { layoutMode, type MessageKey } from '@medsight/shared';
import { useEffect } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { apiBase } from '@/auth/session';
import { BottomNav } from '@/components/shell/bottom-nav';
import { DrawerMenu } from '@/components/shell/drawer-menu';
import { OfflineBanner } from '@/components/shell/offline-banner';
import { SidePanel } from '@/components/shell/side-panel';
import { TopBar } from '@/components/shell/top-bar';
import { HomeScreen } from '@/screens/home-screen';
import { LectureNotesScreen } from '@/screens/lecture-notes-screen';
import { NotesScreen } from '@/screens/notes-screen';
import { PlaceholderScreen } from '@/screens/placeholder-screen';
import { PoolScreen } from '@/screens/pool-screen';
import { ProfileScreen } from '@/screens/profile-screen';
import { SettingsScreen } from '@/screens/settings-screen';
import { SigiScreen } from '@/screens/sigi-screen';
import { AnatomyStudioScreen } from '@/screens/anatomy-studio-screen';
import { CasesScreen } from '@/screens/cases-screen';
import { StaffToolsScreen } from '@/screens/staff-tools-screen';
import { NewsScreen } from '@/screens/news-screen';
import { OpportunitiesScreen } from '@/screens/opportunities-screen';
import { ScanReviewScreen } from '@/screens/scan-review-screen';
import { MarketScreen } from '@/screens/market-screen';
import { BillingScreen } from '@/screens/billing-screen';
import { ArticlesScreen } from '@/screens/articles-screen';
import { LegalScreen } from '@/screens/legal-screen';
import { MessagesScreen } from '@/screens/messages-screen';
import { DmReviewScreen } from '@/screens/dm-review-screen';
import { PlantCellScreen } from '@/screens/plant-cell-screen';
import { useAppStore } from '@/state/app-store';
import { useAppTheme } from '@/theme/use-app-theme';
import { getNotesVault } from '@/vault/runtime';
import { syncNotesVault } from '@/vault/sync';

const placeholderTitle: Record<string, MessageKey> = {
  discover: 'discover',
  catalogs: 'catalogs',
  articles: 'articles',
  cases: 'cases',
  staffTools: 'staffTools',
  myNotes: 'myNotes',
  opportunities: 'opportunities',
  market: 'market',
  news: 'news',
  profile: 'profile',
  settings: 'settings',
  sigi: 'sigi',
};

export function AppShell() {
  const { tokens } = useAppTheme();
  const { width } = useWindowDimensions();
  const route = useAppStore((state) => state.route);
  const connection = useAppStore((state) => state.connection);
  const setConnection = useAppStore((state) => state.setConnection);
  const mode = layoutMode(width);

  async function probeConnection() {
    try {
      await fetch(`${apiBase}/health`);
      setConnection('online');
      const vault = await getNotesVault();
      await vault.markDraftsReady();
      await syncNotesVault();
    } catch {
      setConnection('offline');
    }
  }

  useEffect(() => {
    void probeConnection();
    const onOnline = () => {
      void probeConnection();
    };
    const onOffline = () => setConnection('offline');
    const canListen = typeof window !== 'undefined' && typeof window.addEventListener === 'function';
    if (canListen) {
      window.addEventListener('online', onOnline);
      window.addEventListener('offline', onOffline);
    }
    return () => {
      if (canListen) {
        window.removeEventListener('online', onOnline);
        window.removeEventListener('offline', onOffline);
      }
    };
  }, [setConnection]);

  let body = <HomeScreen tokens={tokens} />;
  if (route === 'lectureNotes') body = <LectureNotesScreen tokens={tokens} />;
  else if (route === 'lesson3d') body = <AnatomyStudioScreen tokens={tokens} />;
  else if (route === 'profile') body = <ProfileScreen tokens={tokens} />;
  else if (route === 'settings') body = <SettingsScreen tokens={tokens} />;
  else if (route === 'sigi') body = <SigiScreen tokens={tokens} />;
  else if (route === 'myNotes') body = <NotesScreen tokens={tokens} />;
  else if (route === 'pool') body = <PoolScreen tokens={tokens} />;
  else if (route === 'cases') body = <CasesScreen tokens={tokens} />;
  else if (route === 'staffTools') body = <StaffToolsScreen tokens={tokens} />;
  else if (route === 'news') body = <NewsScreen tokens={tokens} />;
  else if (route === 'opportunities') body = <OpportunitiesScreen tokens={tokens} />;
  else if (route === 'scanReview') body = <ScanReviewScreen tokens={tokens} />;
  else if (route === 'market') body = <MarketScreen tokens={tokens} />;
  else if (route === 'billing') body = <BillingScreen tokens={tokens} />;
  else if (route === 'articles') body = <ArticlesScreen tokens={tokens} />;
  else if (route === 'legal') body = <LegalScreen tokens={tokens} />;
  else if (route === 'messages') body = <MessagesScreen tokens={tokens} />;
  else if (route === 'dmReview') body = <DmReviewScreen tokens={tokens} />;
  else if (route === 'plantCell') body = <PlantCellScreen tokens={tokens} />;
  else if (route !== 'home') {
    body = <PlaceholderScreen tokens={tokens} titleKey={placeholderTitle[route] ?? 'home'} />;
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: tokens.bg }}>
      <View style={{ flex: 1, flexDirection: mode === 'side-panel' ? 'row' : 'column' }}>
        {mode === 'side-panel' ? <SidePanel tokens={tokens} /> : null}
        <View style={{ flex: 1 }}>
          {route === 'myNotes' ||
          route === 'sigi' ||
          route === 'lectureNotes' ||
          route === 'lesson3d' ||
          route === 'cases' ||
          route === 'staffTools' ||
          route === 'news' ||
          route === 'opportunities' ||
          route === 'articles' ||
          route === 'profile' ||
          route === 'legal' ||
          route === 'messages' ||
          route === 'dmReview' ||
          route === 'plantCell' ? null : (
            <TopBar tokens={tokens} />
          )}
          {connection === 'offline' ? (
            <OfflineBanner tokens={tokens} onRetry={() => void probeConnection()} />
          ) : null}
          <View style={{ flex: 1 }}>{body}</View>
          {mode === 'bottom-nav' ? <BottomNav tokens={tokens} /> : null}
        </View>
      </View>
      <DrawerMenu tokens={tokens} />
    </SafeAreaView>
  );
}
