import { generateVaultKeyBytes, vaultKeyFromHex, vaultKeyToHex } from '@medsight/shared';

import type { KeyValueStore } from '@/vault/memory';
import { fillRandomBytes } from '@/vault/expo-aes';

function createVaultKeyBytes(): Uint8Array {
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    return generateVaultKeyBytes();
  }
  return fillRandomBytes(new Uint8Array(32));
}

const KEY_NAME = 'medsight_vault_key';

let keyChain: Promise<void> = Promise.resolve();

function withKeyLock<T>(task: () => Promise<T>): Promise<T> {
  const run = keyChain.then(task, task);
  keyChain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

export class VaultKeyLossError extends Error {
  constructor() {
    super('Kasa anahtarı yok');
    this.name = 'VaultKeyLossError';
  }
}

export async function loadOrCreateVaultKey(
  keyStore: KeyValueStore,
  options: { createIfMissing: boolean },
): Promise<Uint8Array> {
  return withKeyLock(async () => {
    const existing = await keyStore.getItem(KEY_NAME);
    if (existing) {
      return vaultKeyFromHex(existing);
    }
    if (!options.createIfMissing) {
      throw new VaultKeyLossError();
    }
    const created = vaultKeyToHex(createVaultKeyBytes());
    await keyStore.setItem(KEY_NAME, created);
    return vaultKeyFromHex(created);
  });
}

export async function clearVaultKey(keyStore: KeyValueStore): Promise<void> {
  return withKeyLock(async () => {
    await keyStore.removeItem(KEY_NAME);
  });
}
