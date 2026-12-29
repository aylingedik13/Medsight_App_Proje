import { detectWebGl } from '../screens/anatomy-studio-screen';

describe('kalp WebGL kontrolü', () => {
  it('telefonda document olmadan WebGL açık sayılır', () => {
    expect(detectWebGl('ios')).toBe(true);
    expect(detectWebGl('android')).toBe(true);
  });
});
