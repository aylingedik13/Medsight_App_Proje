import { describe, expect, it } from 'vitest';
import {
  mergeSyncedNotes,
  migrateCachedMaterial,
  migrateVaultDraft,
  migrateVaultNote,
  NoteRejectedError,
  pinNote,
  searchNotes,
  storageContainsPlaintext,
} from '../src/notes.ts';
import {
  decryptVaultPayload,
  encryptVaultPayload,
  generateVaultKeyBytes,
  vaultKeyFromHex,
  vaultKeyToHex,
} from '../src/vault-crypto.ts';

describe('not şeması ve göç', () => {
  it('eski şemalı kaydı yeni sürümde varsayılanlarla açar', () => {
    const note = migrateVaultNote({
      schema_version: 1,
      id: 'n1',
      body: 'Nöbet teslimi\nikinci satır',
    });
    expect(note.schema_version).toBe(2);
    expect(note.title).toBe('Nöbet teslimi');
    expect(note.pinned).toBe(false);
    expect(note.tags).toEqual(['encrypted']);
    expect(note.revision).toBe(1);
    expect(note.deleted).toBe(false);
  });

  it('sürümsüz kaydı reddeder', () => {
    expect(() => migrateVaultNote({ id: 'n1', body: 'x' })).toThrow(NoteRejectedError);
  });

  it('eski taslağı gönderime hazır varsayılanla açar', () => {
    const draft = migrateVaultDraft({ schema_version: 1, id: 'd1', body: 'yarım not' });
    expect(draft.schema_version).toBe(2);
    expect(draft.kind).toBe('note');
    expect(draft.readyToSend).toBe(true);
  });

  it('eski özet kaydını salt okunur önbelleğe taşır', () => {
    const cached = migrateCachedMaterial({
      schema_version: 1,
      id: 's1',
      kind: 'summary',
      text: 'özet metni',
      source_id: 'src-1',
    });
    expect(cached.body).toBe('özet metni');
    expect(cached.sourceId).toBe('src-1');
  });
});

describe('arama sabitleme ve çakışma', () => {
  const base = migrateVaultNote({
    schema_version: 2,
    id: 'n1',
    title: 'Nöbet',
    body: 'gece notu',
    pinned: false,
    tags: ['shift', 'encrypted'],
    revision: 1,
    updatedAt: 10,
    deviceId: 'a',
  });

  it('başlık ve gövdede arar', () => {
    expect(searchNotes([base], 'gece')).toHaveLength(1);
    expect(searchNotes([base], 'yok')).toHaveLength(0);
  });

  it('sabitler', () => {
    const next = pinNote([base], 'n1', true, 20, 'a');
    expect(next[0]?.pinned).toBe(true);
    expect(next[0]?.revision).toBe(2);
  });

  it('iki cihaz aynı notu düzenleyince çakışma kopyası üretir', () => {
    const local = { ...base, body: 'cihaz a', revision: 2, deviceId: 'device-a', updatedAt: 30 };
    const remote = { ...base, body: 'cihaz b', revision: 3, deviceId: 'device-b', updatedAt: 40 };
    const merged = mergeSyncedNotes([local], [remote], 'device-a', 50);
    expect(merged.conflicts).toHaveLength(1);
    expect(merged.notes.some((note) => note.body === 'cihaz b')).toBe(true);
    expect(merged.notes.some((note) => note.body === 'cihaz a' && note.conflictOf === 'n1')).toBe(true);
  });
});

describe('şifreli kasa', () => {
  it('gidiş-dönüş şifreler ve dökümde düz metin bırakmaz', async () => {
    const key = generateVaultKeyBytes();
    const secret = 'hasta adı geçmeyen ders notu';
    const payload = await encryptVaultPayload(key, secret);
    expect(payload.includes(secret)).toBe(false);
    expect(storageContainsPlaintext(payload, [secret])).toBe(false);
    await expect(decryptVaultPayload(key, payload)).resolves.toBe(secret);
  });

  it('anahtar kaybında açılmaz', async () => {
    const key = generateVaultKeyBytes();
    const other = vaultKeyFromHex(vaultKeyToHex(generateVaultKeyBytes()));
    const payload = await encryptVaultPayload(key, 'gizli');
    await expect(decryptVaultPayload(other, payload)).rejects.toThrow(/açılamadı/);
  });
});
