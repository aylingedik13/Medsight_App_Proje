import { readFileSync } from 'fs';
import path from 'path';

describe('uygulama kabuğu 3D yükü', () => {
  it('açılışta plant-cell-screen veya three içe aktarmaz', () => {
    const source = readFileSync(path.resolve(__dirname, '../components/shell/app-shell.tsx'), 'utf8');
    expect(source.includes("from '@/screens/plant-cell-screen'")).toBe(false);
    expect(source.includes("from 'three'")).toBe(false);
    expect(source.includes('@react-three/fiber')).toBe(false);
    expect(source.includes('PlantCellGate')).toBe(true);
  });

  it('geç yükleme kapısı three ve R3F içe aktarmaz', () => {
    const gate = readFileSync(path.resolve(__dirname, '../screens/plant-cell-gate.tsx'), 'utf8');
    const loader = readFileSync(path.resolve(__dirname, '../screens/plant-cell-loader.ts'), 'utf8');
    expect(gate.includes("from 'three'")).toBe(false);
    expect(gate.includes('@react-three/fiber')).toBe(false);
    expect(loader.includes("import('@/screens/plant-cell-screen')")).toBe(true);
  });
});
