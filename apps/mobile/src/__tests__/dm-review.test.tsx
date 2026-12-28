import { cleanup, render, screen, waitFor } from '@testing-library/react-native';

import { DmReviewScreen } from '../screens/dm-review-screen';
import { useAppStore } from '../state/app-store';
import { themeTokens } from '@medsight/shared';

jest.mock('../auth/session', () => ({
  apiFetch: jest.fn(),
}));

const { apiFetch } = jest.requireMock('../auth/session') as { apiFetch: jest.Mock };

describe('DM şikâyet incelemesi', () => {
  afterEach(() => {
    cleanup();
    jest.clearAllMocks();
    useAppStore.setState({ profile: null, route: 'home' });
  });

  it('normal kullanıcıya inceleme açılmaz', async () => {
    apiFetch.mockResolvedValue({
      ok: true,
      json: async () => ({ role: 'user', totpEnabled: false }),
    });
    useAppStore.setState({
      locale: 'tr',
      profile: {
        displayName: 'Ayşe',
        username: 'ayse_med',
        declaredRole: 'student',
        branch: 'nursing',
        role: 'user',
      },
    });
    await render(<DmReviewScreen tokens={themeTokens.light} />);
    await waitFor(() => {
      expect(screen.getByText('Bu inceleme yalnızca 2FA açık yöneticiye açıktır.')).toBeTruthy();
    });
  });
});
