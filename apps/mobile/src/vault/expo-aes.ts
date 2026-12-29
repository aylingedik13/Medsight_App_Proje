import {
  AESEncryptionKey,
  AESSealedData,
  aesDecryptAsync,
  aesEncryptAsync,
  getRandomValues,
} from 'expo-crypto';
import { VaultCryptoError } from '@medsight/shared';

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (const value of bytes) {
    binary += String.fromCharCode(value);
  }
  return btoa(binary);
}

function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

function asRandomTarget(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  if (bytes.buffer instanceof ArrayBuffer) {
    return bytes as Uint8Array<ArrayBuffer>;
  }
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  bytes.set(copy);
  return copy;
}

export function fillRandomBytes(bytes: Uint8Array): Uint8Array {
  const target = asRandomTarget(bytes);
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(target);
    if (target !== bytes) bytes.set(target);
    return bytes;
  }
  getRandomValues(target);
  if (target !== bytes) bytes.set(target);
  return bytes;
}

export async function encryptWithExpoAes(keyBytes: Uint8Array, plaintext: string): Promise<string> {
  if (keyBytes.byteLength !== 32) {
    throw new VaultCryptoError('AES-256 anahtarı 32 bayt olmalıdır');
  }
  const iv = fillRandomBytes(new Uint8Array(12));
  const key = await AESEncryptionKey.import(keyBytes);
  const sealed = await aesEncryptAsync(textEncoder.encode(plaintext), key, {
    nonce: { bytes: iv },
    tagLength: 16,
  });
  const cipher = await sealed.ciphertext({ includeTag: true });
  if (!(cipher instanceof Uint8Array)) {
    throw new VaultCryptoError('Kasa şifrelenemedi');
  }
  return `v1.${bytesToBase64(iv)}.${bytesToBase64(cipher)}`;
}

export async function decryptWithExpoAes(keyBytes: Uint8Array, payload: string): Promise<string> {
  const parts = payload.split('.');
  if (parts.length !== 3 || parts[0] !== 'v1' || !parts[1] || !parts[2]) {
    throw new VaultCryptoError('Şifreli kayıt biçimi geçersiz');
  }
  try {
    const iv = base64ToBytes(parts[1]);
    const cipher = base64ToBytes(parts[2]);
    const key = await AESEncryptionKey.import(keyBytes);
    const sealed = AESSealedData.fromParts(iv, cipher, 16);
    const plain = await aesDecryptAsync(sealed, key);
    if (!(plain instanceof Uint8Array)) {
      throw new VaultCryptoError('Kasa açılamadı');
    }
    return textDecoder.decode(plain);
  } catch (error) {
    if (error instanceof VaultCryptoError) throw error;
    throw new VaultCryptoError('Kasa açılamadı');
  }
}
