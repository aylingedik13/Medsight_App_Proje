import { BackHandler, Platform } from 'react-native';

import { useAppStore } from '@/state/app-store';

export function handleAppBack(confirmExit: () => boolean): boolean {
  const state = useAppStore.getState();
  if (state.detailBack?.()) {
    return true;
  }
  if (state.route === 'messages' && state.messagePane !== 'list') {
    state.openMessages('list');
    return true;
  }
  if (state.route !== 'home' && state.goBack()) {
    return true;
  }
  if (state.route === 'home') {
    confirmExit();
    return true;
  }
  return true;
}

export function bindRouteHistory(confirmExit: () => boolean): () => void {
  const native =
    Platform.OS === 'web'
      ? { remove() {} }
      : BackHandler.addEventListener('hardwareBackPress', () => handleAppBack(confirmExit));

  const history = typeof window !== 'undefined' ? window.history : undefined;
  if (
    Platform.OS !== 'web' ||
    typeof window === 'undefined' ||
    typeof window.addEventListener !== 'function' ||
    typeof history?.pushState !== 'function'
  ) {
    return () => native.remove();
  }

  const marker = { medsight: true };
  history.pushState(marker, '');
  const onPopState = () => {
    const held = handleAppBack(confirmExit);
    if (held) {
      history.pushState(marker, '');
    }
  };
  window.addEventListener('popstate', onPopState);
  return () => {
    native.remove();
    window.removeEventListener('popstate', onPopState);
  };
}
