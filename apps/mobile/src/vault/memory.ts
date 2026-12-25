export type KeyValueStore = {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  removeItem: (key: string) => Promise<void>;
  dump: () => Promise<string>;
};

export function createMemoryKeyValueStore(seed: Record<string, string> = {}): KeyValueStore {
  const data = new Map<string, string>(Object.entries(seed));
  return {
    async getItem(key) {
      return data.get(key) ?? null;
    },
    async setItem(key, value) {
      data.set(key, value);
    },
    async removeItem(key) {
      data.delete(key);
    },
    async dump() {
      return JSON.stringify([...data.entries()]);
    },
  };
}
