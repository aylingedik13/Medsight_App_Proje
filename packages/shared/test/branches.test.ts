import { describe, expect, it } from 'vitest';
import {
  branchSuggestSchema,
  filterBranches,
  isActiveBranchId,
  listActiveBranches,
  registerEmailSchema,
  seedBranchCatalog,
  slugifyBranchId,
} from '../src/index.ts';

describe('branş katalogu', () => {
  it('veri dosyasından lisans ve ön lisans örneklerini yükler', () => {
    const lisans = listActiveBranches(seedBranchCatalog, 'lisans').map((item) => item.id);
    const onlisans = listActiveBranches(seedBranchCatalog, 'onlisans').map((item) => item.id);
    expect(lisans).toEqual(expect.arrayContaining(['medicine', 'dentistry', 'nursing', 'physiotherapy']));
    expect(onlisans).toEqual(expect.arrayContaining(['anesthesia', 'medical_lab', 'dialysis']));
    expect(listActiveBranches(seedBranchCatalog, 'health_worker').length).toBeGreaterThan(0);
    expect(listActiveBranches(seedBranchCatalog, 'other').length).toBeGreaterThan(0);
  });

  it('aramayı ada göre süzer', () => {
    const found = filterBranches(seedBranchCatalog, 'anestezi', 'onlisans');
    expect(found.map((item) => item.id)).toEqual(['anesthesia']);
    expect(filterBranches(seedBranchCatalog, 'yokboyle', 'lisans')).toEqual([]);
  });

  it('kayıtta branşı adla değil kimlikle kabul eder', () => {
    expect(
      registerEmailSchema.safeParse({
        email: 'ayse@example.com',
        password: 'GucluParola1',
        username: 'ayse_med',
        displayName: 'Ayşe Yılmaz',
        declaredRole: 'student',
        branch: 'dentistry',
        adultConfirmed: true,
        deviceId: 'device-aaa-111',
      }).success,
    ).toBe(true);
    expect(
      registerEmailSchema.safeParse({
        email: 'ayse@example.com',
        password: 'GucluParola1',
        username: 'ayse_med',
        displayName: 'Ayşe Yılmaz',
        declaredRole: 'student',
        branch: 'Diş Hekimliği',
        adultConfirmed: true,
        deviceId: 'device-aaa-111',
      }).success,
    ).toBe(false);
  });

  it('pasif branşı seçilebilir saymaz', () => {
    const catalog = seedBranchCatalog.map((item) =>
      item.id === 'nursing' ? { ...item, active: false } : item,
    );
    expect(isActiveBranchId(catalog, 'nursing')).toBe(false);
    expect(isActiveBranchId(seedBranchCatalog, 'nursing')).toBe(true);
  });

  it('öneri adını ve kategoriyi doğrular', () => {
    expect(
      branchSuggestSchema.safeParse({
        schema_version: 1,
        name: 'Perfüzyon',
        category: 'lisans',
      }).success,
    ).toBe(true);
    expect(branchSuggestSchema.safeParse({ schema_version: 1, name: 'A', category: 'lisans' }).success).toBe(
      false,
    );
    expect(slugifyBranchId('Ağız ve Diş')).toBe('agiz_ve_dis');
  });
});
