import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { getDeviceId } from '@/auth/session';
import { createMemoryKeyValueStore, type KeyValueStore } from '@/vault/memory';
import { createNotesVault, type NotesVault } from '@/vault/notes-vault';

let vaultPromise: Promise<NotesVault> | null = null;
const webStorage = createMemoryKeyValueStore();
const webKeys = createMemoryKeyValueStore();

function nativeStorage(): KeyValueStore {
  return {
    getItem: (key) => AsyncStorage.getItem(key),
    setItem: (key, value) => AsyncStorage.setItem(key, value),
    removeItem: (key) => AsyncStorage.removeItem(key),
    async dump() {
      const keys = await AsyncStorage.getAllKeys();
      const pairs = await AsyncStorage.multiGet(keys);
      return JSON.stringify(pairs);
    },
  };
}

function nativeKeyStore(): KeyValueStore {
  return {
    async getItem(key) {
      return SecureStore.getItemAsync(key);
    },
    async setItem(key, value) {
      await SecureStore.setItemAsync(key, value);
    },
    async removeItem(key) {
      await SecureStore.deleteItemAsync(key);
    },
    async dump() {
      return '';
    },
  };
}

export async function getNotesVault(): Promise<NotesVault> {
  if (!vaultPromise) {
    vaultPromise = (async () => {
      const deviceId = await getDeviceId();
      if (Platform.OS === 'web') {
        return createNotesVault({
          storage: webStorage,
          keyStore: webKeys,
          deviceId,
        });
      }
      return createNotesVault({
        storage: nativeStorage(),
        keyStore: nativeKeyStore(),
        deviceId,
      });
    })();
  }
  return vaultPromise;
}

export async function wipeNotesVault(): Promise<void> {
  const vault = await getNotesVault();
  await vault.wipe();
  vaultPromise = null;
}
