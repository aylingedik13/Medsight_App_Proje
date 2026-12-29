import {
  decryptVaultPayload as decryptWithWebCrypto,
  encryptVaultPayload as encryptWithWebCrypto,
} from '@medsight/shared';

import { decryptWithExpoAes, encryptWithExpoAes } from '@/vault/expo-aes';

function hasWebCrypto(): boolean {
  return typeof globalThis.crypto?.subtle?.encrypt === 'function';
}

export async function encryptVaultPayload(keyBytes: Uint8Array, plaintext: string): Promise<string> {
  if (hasWebCrypto()) {
    return encryptWithWebCrypto(keyBytes, plaintext);
  }
  return encryptWithExpoAes(keyBytes, plaintext);
}

export async function decryptVaultPayload(keyBytes: Uint8Array, payload: string): Promise<string> {
  if (hasWebCrypto()) {
    return decryptWithWebCrypto(keyBytes, payload);
  }
  return decryptWithExpoAes(keyBytes, payload);
}
