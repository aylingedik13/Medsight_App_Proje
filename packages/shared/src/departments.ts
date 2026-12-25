export const departmentCatalog = {
  lisans: [
    { id: 'nursing', labelTr: 'Hemşirelik', labelEn: 'Nursing' },
    { id: 'medicine', labelTr: 'Tıp', labelEn: 'Medicine' },
    { id: 'pharmacy', labelTr: 'Eczacılık', labelEn: 'Pharmacy' },
    { id: 'midwifery', labelTr: 'Ebelik', labelEn: 'Midwifery' },
    { id: 'dentistry', labelTr: 'Diş Hekimliği', labelEn: 'Dentistry' },
  ],
  onlisans: [
    { id: 'anesthesia', labelTr: 'Anestezi', labelEn: 'Anesthesia' },
    { id: 'lab', labelTr: 'Tıbbi Laboratuvar Teknikleri', labelEn: 'Medical Laboratory Techniques' },
    { id: 'emergency', labelTr: 'İlk ve Acil Yardım', labelEn: 'First and Emergency Aid' },
    { id: 'imaging', labelTr: 'Tıbbi Görüntüleme Teknikleri', labelEn: 'Medical Imaging Techniques' },
    { id: 'or', labelTr: 'Ameliyathane Hizmetleri', labelEn: 'Operating Room Services' },
  ],
} as const;

export type DepartmentId = string;

export function departmentLabel(
  locale: string,
  item: { labelTr: string; labelEn: string },
): string {
  return locale === 'tr' ? item.labelTr : item.labelEn;
}

export function filterDepartments(
  query: string,
  extras: { id: string; labelTr: string; labelEn: string }[],
) {
  const needle = query.trim().toLocaleLowerCase('tr');
  if (!needle) {
    return {
      lisans: [...departmentCatalog.lisans],
      onlisans: [...departmentCatalog.onlisans],
      extras,
    };
  }
  const match = (item: { labelTr: string; labelEn: string }) =>
    item.labelTr.toLocaleLowerCase('tr').includes(needle) ||
    item.labelEn.toLocaleLowerCase('en').includes(needle);
  return {
    lisans: departmentCatalog.lisans.filter(match),
    onlisans: departmentCatalog.onlisans.filter(match),
    extras: extras.filter(match),
  };
}
