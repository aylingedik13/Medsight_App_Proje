export type DoiRecord = {
  doi: string;
  exists: boolean;
  retracted: boolean;
  journal: string;
  year: number;
};

export type DoiAdapter = {
  resolve: (doi: string) => Promise<DoiRecord>;
};

export function createMockDoiAdapter(known: Record<string, Partial<DoiRecord>> = {}): DoiAdapter {
  return {
    async resolve(doi: string) {
      const key = doi.trim().toLowerCase();
      const hit = known[key];
      if (hit) {
        return {
          doi: key,
          exists: hit.exists ?? true,
          retracted: hit.retracted ?? false,
          journal: hit.journal ?? 'MEDSIGHT izinli katalog',
          year: hit.year ?? 2020,
        };
      }
      if (key.startsWith('10.9999/')) {
        return { doi: key, exists: false, retracted: false, journal: '', year: 0 };
      }
      if (key.startsWith('10.0000/') || /^10\.\d{4,9}\/\S+$/i.test(key)) {
        return {
          doi: key,
          exists: true,
          retracted: key.includes('retracted'),
          journal: 'MEDSIGHT izinli katalog',
          year: 2020,
        };
      }
      return { doi: key, exists: false, retracted: false, journal: '', year: 0 };
    },
  };
}
