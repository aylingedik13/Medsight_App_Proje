import { existsSync, readFileSync } from 'fs';
import path from 'path';

const { shouldUseThreeEsm } = jest.requireActual('../../metro-three-resolver') as {
  shouldUseThreeEsm: (moduleName: string, platform: string) => boolean;
};

describe('three Metro çözümü', () => {
  const projectRoot = path.resolve(__dirname, '../..');
  const workspaceRoot = path.resolve(projectRoot, '../..');

  it('native platformda three ESM dosyasına yönlenir', () => {
    expect(shouldUseThreeEsm('three', 'ios')).toBe(true);
    expect(shouldUseThreeEsm('three', 'android')).toBe(true);
    expect(shouldUseThreeEsm('three', 'web')).toBe(false);
    expect(shouldUseThreeEsm('react', 'ios')).toBe(false);
    expect(shouldUseThreeEsm('three/build/three.cjs', 'ios')).toBe(false);
  });

  it('üç ESM dosyası CJS uyarısı içermez', () => {
    const candidates = [
      path.join(projectRoot, 'node_modules/three/build/three.module.js'),
      path.join(workspaceRoot, 'node_modules/three/build/three.module.js'),
    ];
    const file = candidates.find((candidate) => existsSync(candidate));
    expect(file).toBeTruthy();
    const source = readFileSync(file as string, 'utf8');
    expect(source.includes('THREE_CJS_DEPRECATED')).toBe(false);
    expect(source.includes('process.emitWarning')).toBe(false);
  });
});
