import { generateVaultKeyBytes, vaultKeyFromHex, vaultKeyToHex } from '@medsight/shared';

import type { KeyValueStore } from '@/vault/memory';

const KEY_NAME = 'medsight_vault_key';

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
  const existing = await keyStore.getItem(KEY_NAME);
  if (existing) {
    return vaultKeyFromHex(existing);
  }
  if (!options.createIfMissing) {
    throw new VaultKeyLossError();
  }
  const created = vaultKeyToHex(generateVaultKeyBytes());
  await keyStore.setItem(KEY_NAME, created);
  return vaultKeyFromHex(created);
}

export async function clearVaultKey(keyStore: KeyValueStore): Promise<void> {
  await keyStore.removeItem(KEY_NAME);
}
