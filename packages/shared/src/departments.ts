import {
  branchLabel,
  filterBranches,
  listActiveBranches,
  seedBranchCatalog,
  type BranchRecord,
} from './branches.ts';

export type DepartmentId = string;

export const departmentCatalog = {
  lisans: listActiveBranches(seedBranchCatalog, 'lisans').map(toDepartment),
  onlisans: listActiveBranches(seedBranchCatalog, 'onlisans').map(toDepartment),
};

function toDepartment(item: BranchRecord) {
  return { id: item.id, labelTr: item.nameTr, labelEn: item.nameEn };
}

export function departmentLabel(
  locale: string,
  item: { labelTr: string; labelEn: string },
): string {
  return branchLabel(locale, { nameTr: item.labelTr, nameEn: item.labelEn });
}

export function filterDepartments(
  query: string,
  extras: { id: string; labelTr: string; labelEn: string }[],
) {
  const lisans = filterBranches(seedBranchCatalog, query, 'lisans').map(toDepartment);
  const onlisans = filterBranches(seedBranchCatalog, query, 'onlisans').map(toDepartment);
  const needle = query.trim().toLocaleLowerCase('tr');
  const extraItems = needle
    ? extras.filter(
        (item) =>
          item.labelTr.toLocaleLowerCase('tr').includes(needle) ||
          item.labelEn.toLocaleLowerCase('en').includes(needle),
      )
    : extras;
  return { lisans, onlisans, extras: extraItems };
}
