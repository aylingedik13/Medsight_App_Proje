import { themeTokens } from '@medsight/shared';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { PlantCellGate } from '../screens/plant-cell-gate';

const asyncWait = { timeout: 5000 };

jest.mock('../i18n/detect-device-locale', () => ({
  detectDeviceLocale: jest.fn(() => 'tr'),
}));

describe('bitki hücresi geç yükleme', () => {
  afterEach(() => {
    cleanup();
  });

  it('yüklenemezse hata ve Tekrar Dene gösterir, yeniden dener', async () => {
    const loadScreen = jest
      .fn()
      .mockRejectedValueOnce(new Error('three failed'))
      .mockResolvedValueOnce({
        PlantCellScreen: () => <Text>Bitki hücresi yüklendi</Text>,
      });

    await render(<PlantCellGate tokens={themeTokens.light} loadScreen={loadScreen} />);
    expect(await screen.findByText('Model yüklenemedi.', {}, asyncWait)).toBeTruthy();
    expect(screen.getByText('Tekrar Dene')).toBeTruthy();

    await fireEvent.press(screen.getByText('Tekrar Dene'));
    expect(await screen.findByText('Bitki hücresi yüklendi', {}, asyncWait)).toBeTruthy();
    expect(loadScreen).toHaveBeenCalledTimes(2);
  });

  it('varsayılan yükleyici ekranı açar', async () => {
    await render(<PlantCellGate tokens={themeTokens.light} />);
    expect(await screen.findByText('Bitki Hücresi, Organellere Göre Renk Kodlaması', {}, asyncWait)).toBeTruthy();
  }, 40000);
});
