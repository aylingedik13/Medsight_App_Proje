import { themeTokens } from '@medsight/shared';
import { render, screen } from '@testing-library/react-native';

import { PlantCellScreen } from '../screens/plant-cell-screen';
import { useAppStore } from '../state/app-store';

jest.mock('@medsight/shared', () => {
  const actual = jest.requireActual('@medsight/shared') as typeof import('@medsight/shared');
  return {
    ...actual,
    canOpenLicensedModel: () => ({ open: false, reason: 'missing_license' }),
  };
});

jest.mock('../i18n/detect-device-locale', () => ({
  detectDeviceLocale: jest.fn(() => 'tr'),
}));

describe('bitki hücresi lisans kapısı', () => {
  it('lisans kapısı kapalıyken atıf ekranda kalır', async () => {
    useAppStore.setState({ locale: 'tr', connection: 'online', fontScale: 1 });
    await render(<PlantCellScreen tokens={themeTokens.light} />);
    expect(screen.getByText('Lisans veya kaynak doğrulanamadı; model açılmadı.')).toBeTruthy();
    expect(
      screen.getByText(
        'Plant Cell, Color Coded by Organelle, Julian Neagu (VisionVix), CC BY 4.0, NIH 3D 3DPX-024218. Boyut için küçültülmüştür.',
      ),
    ).toBeTruthy();
    expect(screen.queryByText('Sıfırla')).toBeNull();
    expect(screen.queryByLabelText('Bilgi')).toBeNull();
  });
});
