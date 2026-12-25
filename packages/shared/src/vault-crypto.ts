const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

export class VaultCryptoError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'VaultCryptoError';
  }
}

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

function requireSubtle(): SubtleCrypto {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new VaultCryptoError('AES-256 için Web Crypto yok');
  }
  return subtle;
}

export function generateVaultKeyBytes(): Uint8Array {
  const bytes = new Uint8Array(32);
  if (!globalThis.crypto?.getRandomValues) {
    throw new VaultCryptoError('Rastgele anahtar üretilemedi');
  }
  globalThis.crypto.getRandomValues(bytes);
  return bytes;
}

export function vaultKeyToHex(bytes: Uint8Array): string {
  return [...bytes].map((value) => value.toString(16).padStart(2, '0')).join('');
}

export function vaultKeyFromHex(hex: string): Uint8Array {
  if (!/^[0-9a-f]{64}$/i.test(hex)) {
    throw new VaultCryptoError('Kasa anahtarı geçersiz');
  }
  const bytes = new Uint8Array(32);
  for (let index = 0; index < 32; index += 1) {
    bytes[index] = Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16);
  }
  return bytes;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

async function importAesKey(keyBytes: Uint8Array): Promise<CryptoKey> {
  if (keyBytes.byteLength !== 32) {
    throw new VaultCryptoError('AES-256 anahtarı 32 bayt olmalıdır');
  }
  return requireSubtle().importKey('raw', toArrayBuffer(keyBytes), 'AES-GCM', false, ['encrypt', 'decrypt']);
}

export async function encryptVaultPayload(keyBytes: Uint8Array, plaintext: string): Promise<string> {
  const iv = new Uint8Array(12);
  globalThis.crypto.getRandomValues(iv);
  const cipher = await requireSubtle().encrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    await importAesKey(keyBytes),
    textEncoder.encode(plaintext),
  );
  return `v1.${bytesToBase64(iv)}.${bytesToBase64(new Uint8Array(cipher))}`;
}

export async function decryptVaultPayload(keyBytes: Uint8Array, payload: string): Promise<string> {
  const parts = payload.split('.');
  if (parts.length !== 3 || parts[0] !== 'v1' || !parts[1] || !parts[2]) {
    throw new VaultCryptoError('Şifreli kayıt biçimi geçersiz');
  }
  try {
    const plain = await requireSubtle().decrypt(
      { name: 'AES-GCM', iv: toArrayBuffer(base64ToBytes(parts[1])) },
      await importAesKey(keyBytes),
      toArrayBuffer(base64ToBytes(parts[2])),
    );
    return textDecoder.decode(plain);
  } catch {
    throw new VaultCryptoError('Kasa açılamadı');
  }
}
