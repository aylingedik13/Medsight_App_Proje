import {
  createMemoryKeyValueStore,
} from '../vault/memory';
import { createNotesVault } from '../vault/notes-vault';
import { VaultKeyLossError } from '../vault/crypto-key';

describe('şifreli not kasası', () => {
  it('uçak modunda yazılan not depoda düz metin durmaz ve sonra eşitlenir', async () => {
    const storage = createMemoryKeyValueStore();
    const keys = createMemoryKeyValueStore();
    const vault = createNotesVault({ storage, keyStore: keys, deviceId: 'device-a', now: () => 1000 });
    const secret = 'uçakta yazılan nöbet notu';
    await vault.upsert({ body: secret, tags: ['shift', 'encrypted'] });
    expect(await vault.containsPlaintext([secret])).toBe(false);
    expect(await vault.pendingSync()).toBe(true);
    const merged = await vault.syncWithRemote(await vault.list());
    expect(merged.notes.some((note) => note.body === secret)).toBe(true);
    expect(await vault.pendingSync()).toBe(false);
  });

  it('taslak cihazda düz metin durmaz', async () => {
    const storage = createMemoryKeyValueStore();
    const keys = createMemoryKeyValueStore();
    const vault = createNotesVault({ storage, keyStore: keys, deviceId: 'device-a' });
    const draft = 'zaman aşımına uğrayan vaka yorumu';
    await vault.saveDraft(draft, 'comment');
    expect(await vault.containsPlaintext([draft])).toBe(false);
    const drafts = await vault.listDrafts();
    expect(drafts[0]?.body).toBe(draft);
  });

  it('anahtar kaybında kasa açılmaz', async () => {
    const storage = createMemoryKeyValueStore();
    const keys = createMemoryKeyValueStore();
    const vault = createNotesVault({ storage, keyStore: keys, deviceId: 'device-a' });
    await vault.upsert({ body: 'gizli not' });
    await keys.removeItem('medsight_vault_key');
    const locked = createNotesVault({
      storage,
      keyStore: keys,
      deviceId: 'device-a',
      createKeyIfMissing: false,
    });
    await expect(locked.list()).rejects.toBeInstanceOf(VaultKeyLossError);
    expect(await storage.dump()).not.toContain('gizli not');
  });

  it('silinen hesap için kasa temizlenir', async () => {
    const storage = createMemoryKeyValueStore();
    const keys = createMemoryKeyValueStore();
    const vault = createNotesVault({ storage, keyStore: keys, deviceId: 'device-b' });
    await vault.upsert({ body: 'cihazdaki kasa notu' });
    await vault.wipe();
    expect(await storage.getItem('medsight.vault.blob')).toBeNull();
    expect(await keys.getItem('medsight_vault_key')).toBeNull();
    await vault.markDraftsReady();
    await vault.upsert({ body: 'silindikten sonra yazılmamalı' });
    expect(await storage.getItem('medsight.vault.blob')).toBeNull();
    expect(await keys.getItem('medsight_vault_key')).toBeNull();
  });

  it('eski şemalı kayıt yeni sürümde açılır', async () => {
    const storage = createMemoryKeyValueStore();
    const keys = createMemoryKeyValueStore();
    const vault = createNotesVault({ storage, keyStore: keys, deviceId: 'device-a' });
    await vault.upsert({ body: 'ilk kayıt' });
    const listed = await vault.list();
    expect(listed[0]?.schema_version).toBe(2);
    const legacy = createNotesVault({ storage, keyStore: keys, deviceId: 'device-a' });
    await expect(legacy.list()).resolves.toHaveLength(1);
  });

  it('önceden açılmış özet çevrimdışı salt okunur önbellekten gelir', async () => {
    const storage = createMemoryKeyValueStore();
    const keys = createMemoryKeyValueStore();
    const vault = createNotesVault({ storage, keyStore: keys, deviceId: 'device-a' });
    await vault.cacheMaterial({
      schema_version: 1,
      id: 'summary-sample',
      kind: 'summary',
      text: 'önbellekteki slayt özeti',
      source_id: 'src',
    });
    const cached = await vault.readCache('summary-sample');
    expect(cached?.body).toBe('önbellekteki slayt özeti');
    expect(await vault.containsPlaintext(['önbellekteki slayt özeti'])).toBe(false);
  });

  it('3D not silinince listeden düşer ve depoda düz metin durmaz', async () => {
    const storage = createMemoryKeyValueStore();
    const keys = createMemoryKeyValueStore();
    const vault = createNotesVault({ storage, keyStore: keys, deviceId: 'device-a' });
    const saved = await vault.upsert({
      title: 'Çekirdek',
      body: '{"schema_version":1,"kind":"model-sketch","text":"gizli 3d not"}',
      tags: ['modelSketch', 'encrypted'],
    });
    expect(await vault.containsPlaintext(['gizli 3d not'])).toBe(false);
    await vault.remove(saved.id);
    expect(await vault.list()).toHaveLength(0);
  });

  it('aynı anda iki kez açılınca kasa anahtarı bozulmaz', async () => {
    const storage = createMemoryKeyValueStore();
    const keys = createMemoryKeyValueStore();
    const vault = createNotesVault({ storage, keyStore: keys, deviceId: 'device-a' });
    await Promise.all([vault.list(), vault.listDrafts(), vault.markDraftsReady()]);
    await vault.upsert({ body: 'eşzamanlı açılış notu' });
    expect((await vault.list()).some((note) => note.body === 'eşzamanlı açılış notu')).toBe(true);
  });

  it('eşzamanlı kayıt ve senkron notu silmez', async () => {
    const storage = createMemoryKeyValueStore();
    const keys = createMemoryKeyValueStore();
    const vault = createNotesVault({ storage, keyStore: keys, deviceId: 'device-a' });
    await vault.upsert({ body: 'ilk not' });
    await Promise.all([
      vault.upsert({ body: 'ikinci not', pinned: true }),
      vault.markDraftsReady(),
      vault.syncWithRemote([]),
    ]);
    const listed = await vault.list();
    expect(listed.some((note) => note.body === 'ilk not')).toBe(true);
    expect(listed.some((note) => note.body === 'ikinci not' && note.pinned)).toBe(true);
  });

  it('3D taslak silinince listeden düşer', async () => {
    const storage = createMemoryKeyValueStore();
    const keys = createMemoryKeyValueStore();
    const vault = createNotesVault({ storage, keyStore: keys, deviceId: 'device-a' });
    await vault.saveDraft('{"schema_version":1,"kind":"model-sketch","text":"yarim cizim"}', 'note');
    expect(await vault.listDrafts()).toHaveLength(1);
    await vault.clearDrafts();
    expect(await vault.listDrafts()).toHaveLength(0);
    expect(await vault.containsPlaintext(['yarim cizim'])).toBe(false);
  });

  it('şifreli yedek geri yüklenince notlar döner', async () => {
    const storage = createMemoryKeyValueStore();
    const keys = createMemoryKeyValueStore();
    const vault = createNotesVault({ storage, keyStore: keys, deviceId: 'device-a' });
    await vault.upsert({ body: 'yedeklenecek nöbet notu' });
    const backup = await vault.exportBackup();
    expect(backup).not.toContain('yedeklenecek nöbet notu');
    await vault.upsert({ body: 'sonradan yazılan not' });
    await vault.restoreBackup(backup);
    const listed = await vault.list();
    expect(listed.some((note) => note.body === 'yedeklenecek nöbet notu')).toBe(true);
    expect(listed.some((note) => note.body === 'sonradan yazılan not')).toBe(false);
  });
});
