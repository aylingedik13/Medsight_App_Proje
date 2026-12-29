import { decryptVaultPayload, encryptVaultPayload, generateVaultKeyBytes } from '@medsight/shared';

import { decryptWithExpoAes, encryptWithExpoAes } from '../vault/expo-aes';
import { decryptVaultPayload as decryptMobile, encryptVaultPayload as encryptMobile } from '../vault/payload-crypto';

jest.mock('expo-crypto', () => {
  const { webcrypto } = jest.requireActual('node:crypto') as typeof import('node:crypto');

  class EncryptionKey {
    bytesRaw: Uint8Array;
    constructor(bytes: Uint8Array) {
      this.bytesRaw = bytes;
    }
    static async import(bytes: Uint8Array) {
      return new EncryptionKey(bytes);
    }
  }

  class SealedData {
    ivBytes: Uint8Array;
    cipherBytes: Uint8Array;
    constructor(iv: Uint8Array, cipher: Uint8Array) {
      this.ivBytes = iv;
      this.cipherBytes = cipher;
    }
    static fromParts(iv: Uint8Array, ciphertextWithTag: Uint8Array) {
      return new SealedData(iv, ciphertextWithTag);
    }
    async ciphertext() {
      return this.cipherBytes;
    }
    async iv() {
      return this.ivBytes;
    }
  }

  return {
    getRandomValues: <T extends Uint8Array>(typedArray: T) => webcrypto.getRandomValues(typedArray),
    AESEncryptionKey: EncryptionKey,
    AESSealedData: SealedData,
    aesEncryptAsync: async (
      plaintext: Uint8Array,
      key: EncryptionKey,
      options: { nonce: { bytes: Uint8Array } },
    ) => {
      const iv = options.nonce.bytes;
      const cryptoKey = await webcrypto.subtle.importKey('raw', key.bytesRaw, 'AES-GCM', false, ['encrypt']);
      const cipher = new Uint8Array(await webcrypto.subtle.encrypt({ name: 'AES-GCM', iv }, cryptoKey, plaintext));
      return SealedData.fromParts(iv, cipher);
    },
    aesDecryptAsync: async (sealed: SealedData, key: EncryptionKey) => {
      const cryptoKey = await webcrypto.subtle.importKey('raw', key.bytesRaw, 'AES-GCM', false, ['decrypt']);
      const plain = await webcrypto.subtle.decrypt(
        { name: 'AES-GCM', iv: sealed.ivBytes },
        cryptoKey,
        sealed.cipherBytes,
      );
      return new Uint8Array(plain);
    },
  };
});

describe('kasa biçim uyumu', () => {
  it('web kaydını native yol açar, native kaydı web açar', async () => {
    const key = generateVaultKeyBytes();
    const secret = 'uyumlu kasa kaydı';
    const webPayload = await encryptVaultPayload(key, secret);
    await expect(decryptWithExpoAes(key, webPayload)).resolves.toBe(secret);

    const nativePayload = await encryptWithExpoAes(key, secret);
    expect(nativePayload.startsWith('v1.')).toBe(true);
    expect(nativePayload.includes(secret)).toBe(false);
    await expect(decryptVaultPayload(key, nativePayload)).resolves.toBe(secret);
  });

  it('Web Crypto yokken mobil yol expo AES kullanır', async () => {
    const original = globalThis.crypto;
    Object.defineProperty(globalThis, 'crypto', { configurable: true, value: undefined });
    try {
      const key = new Uint8Array(32);
      key[0] = 7;
      const payload = await encryptMobile(key, 'native kasa');
      await expect(decryptMobile(key, payload)).resolves.toBe('native kasa');
    } finally {
      Object.defineProperty(globalThis, 'crypto', { configurable: true, value: original });
    }
  });
});
