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

jest.mock('./src/screens/plant-cell-loader', () => ({
  importPlantCellScreen: () => Promise.resolve(jest.requireActual('./src/screens/plant-cell-screen')),
}));

jest.mock('./src/screens/plant-cell-stage', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    PlantCellStage: ({
      onReady,
      onError,
    }: {
      onReady: (capture: () => Promise<string>) => void;
      onError: () => void;
    }) => {
      React.useEffect(() => {
        if (globalThis.__MEDSIGHT_PLANT_CELL_FAIL === true) {
          onError();
          return;
        }
        if (globalThis.__MEDSIGHT_PLANT_CELL_HOLD === true) {
          return;
        }
        onReady(async () => {
          if (globalThis.__MEDSIGHT_PLANT_CELL_CAPTURE_FAIL === true) {
            throw new Error("Missing 'READ' permission");
          }
          return 'data:image/jpeg;base64,aaa';
        });
      }, [onError, onReady]);
      return React.createElement(View, { accessibilityLabel: 'plant-cell-stage' });
    },
  };
});

// React Native loads these through lazy getters. The first access transforms a large
// module tree, and with Jest cache disabled that cost can exceed a test timeout.
const rn = require('react-native');
void rn.FlatList;
void rn.Image;
void rn.Linking;
void rn.Modal;
void rn.Pressable;
void rn.ScrollView;
void rn.Share;
void rn.Text;
void rn.TextInput;
