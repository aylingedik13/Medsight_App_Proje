for (const name of [
  'fetch',
  'URL',
  'URLSearchParams',
  'TextDecoder',
  'TextDecoderStream',
  'TextEncoderStream',
  'DOMException',
  'structuredClone',
  '__ExpoImportMetaRegistry',
]) {
  void globalThis[name];
}

jest.mock('@react-native-async-storage/async-storage', () => {
  const data = new Map();
  return {
    __esModule: true,
    default: {
      getItem: async (key) => data.get(key) ?? null,
      setItem: async (key, value) => {
        data.set(key, value);
      },
      removeItem: async (key) => {
        data.delete(key);
      },
      getAllKeys: async () => [...data.keys()],
      multiGet: async (keys) => keys.map((key) => [key, data.get(key) ?? null]),
      clear: async () => {
        data.clear();
      },
    },
  };
});

jest.mock('expo-secure-store', () => {
  const data = new Map();
  return {
    getItemAsync: async (key) => data.get(key) ?? null,
    setItemAsync: async (key, value) => {
      data.set(key, value);
    },
    deleteItemAsync: async (key) => {
      data.delete(key);
    },
  };
});

jest.mock('expo-document-picker', () => ({
  getDocumentAsync: async () => ({ canceled: true, assets: [] }),
}));

jest.mock('expo-screen-capture', () => ({
  preventScreenCaptureAsync: async () => undefined,
  allowScreenCaptureAsync: async () => undefined,
}));
