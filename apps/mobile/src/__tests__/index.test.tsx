import { fireEvent, render, screen } from '@testing-library/react-native';
import HomeScreen from '../app/index';

jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  default: () => 'light',
}));

describe('Faz 00 iskelet ekranı', () => {
  it('eğitim uyarısını ve başlığı gösterir', async () => {
    await render(<HomeScreen />);
    expect(screen.getByText('MEDSIGHT')).toBeTruthy();
    expect(screen.getByText('MEDSIGHT eğitim amaçlıdır; tanı veya tedavi koymaz.')).toBeTruthy();
  });

  it('tema değiştirilebilir', async () => {
    await render(<HomeScreen />);
    expect(screen.getByText('Aydınlık tema')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Temayı değiştir'));
    expect(screen.getByText('Karanlık tema')).toBeTruthy();
  });
});
