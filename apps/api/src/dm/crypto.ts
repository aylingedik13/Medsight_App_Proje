import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto';

export type EncryptedBlob = {
  iv: string;
  tag: string;
  cipher: string;
};

export function deriveDmKey(secret: string): Buffer {
  return scryptSync(secret, 'medsight-dm-v1', 32);
}

export function encryptDmText(plain: string, key: Buffer): EncryptedBlob {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return {
    iv: iv.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
    cipher: encrypted.toString('base64'),
  };
}

export function decryptDmText(blob: EncryptedBlob, key: Buffer): string {
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(blob.iv, 'base64'));
  decipher.setAuthTag(Buffer.from(blob.tag, 'base64'));
  return Buffer.concat([decipher.update(Buffer.from(blob.cipher, 'base64')), decipher.final()]).toString('utf8');
}

export function blobLooksEncrypted(blob: EncryptedBlob, plain: string): boolean {
  return blob.cipher !== plain && !blob.cipher.includes(plain);
}

export function encryptDmBytes(bytes: Uint8Array, key: Buffer): EncryptedBlob {
  return encryptDmText(Buffer.from(bytes).toString('base64'), key);
}

export function decryptDmBytes(blob: EncryptedBlob, key: Buffer): Uint8Array {
  return Uint8Array.from(Buffer.from(decryptDmText(blob, key), 'base64'));
}
