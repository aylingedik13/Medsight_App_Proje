import { afterEach, describe, expect, it } from 'vitest';
import { migrateVaultNote } from '@medsight/shared';
import { buildApp } from '../src/app.ts';
import { createMemoryStore } from '../src/identity/memory-store.ts';
import { createIdentityService } from '../src/identity/service.ts';
import { createMockSmsAdapter } from '../src/identity/sms.ts';
import { createNotesMemoryStore } from '../src/notes/memory-store.ts';
import { createNotesService } from '../src/notes/service.ts';
import { createMemoryAuditLog } from '../src/privacy/audit.ts';

const deviceA = 'device-notes-a';
const deviceB = 'device-notes-b';

function registerBody(suffix: string, deviceId: string) {
  return {
    email: `${suffix}@example.com`,
    password: 'GucluParola1',
    username: `user_${suffix}`,
    displayName: 'Ayşe Yılmaz',
    declaredRole: 'student',
    branch: 'nursing',
    adultConfirmed: true,
    deviceId,
  };
}

describe('not senkronu', () => {
  const apps: Array<Awaited<ReturnType<typeof buildApp>>> = [];

  afterEach(async () => {
    await Promise.all(apps.splice(0).map((app) => app.close()));
  });

  async function setup() {
    const identityStore = createMemoryStore();
    const notesStore = createNotesMemoryStore();
    const identity = createIdentityService(identityStore, createMockSmsAdapter(), Date.now, {
      onAnonymized: (userId) => {
        notesStore.deleteByOwner(userId);
      },
    });
    const notes = createNotesService(notesStore, identity);
    const audit = createMemoryAuditLog();
    const app = await buildApp({
      pingDatabase: async () => true,
      pingRedis: async () => true,
      identity,
      notes,
      audit,
    });
    apps.push(app);
    return { app, identity, notes, notesStore, audit };
  }

  it('oturumsuz not listesini reddeder', async () => {
    const { app } = await setup();
    const response = await app.inject({ method: 'GET', url: '/notes' });
    expect(response.statusCode).toBe(401);
  });

  it('uçak modunda yazılan not sonra eşitlenir', async () => {
    const { app } = await setup();
    const registered = await app.inject({
      method: 'POST',
      url: '/auth/register/email',
      payload: registerBody('sync', deviceA),
    });
    const token = registered.json().tokens.accessToken as string;
    const note = migrateVaultNote({
      schema_version: 1,
      id: 'offline-1',
      body: 'uçakta yazılan nöbet notu',
    });
    const synced = await app.inject({
      method: 'POST',
      url: '/notes/sync',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 2, deviceId: deviceA, notes: [note] },
    });
    expect(synced.statusCode).toBe(200);
    expect(synced.json().notes).toHaveLength(1);
    expect(synced.json().notes[0].schema_version).toBe(2);
  });

  it('iki cihazda aynı not düzenlenince çakışma döner', async () => {
    const { app } = await setup();
    const registered = await app.inject({
      method: 'POST',
      url: '/auth/register/email',
      payload: registerBody('conflict', deviceA),
    });
    const token = registered.json().tokens.accessToken as string;
    const first = migrateVaultNote({
      schema_version: 2,
      id: 'shared-1',
      title: 'Ortak',
      body: 'ilk',
      pinned: false,
      tags: ['encrypted'],
      revision: 1,
      updatedAt: 10,
      deviceId: deviceA,
    });
    await app.inject({
      method: 'POST',
      url: '/notes/sync',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 2, deviceId: deviceA, notes: [first] },
    });
    const deviceBNote = { ...first, body: 'cihaz b', revision: 2, deviceId: deviceB, updatedAt: 20 };
    await app.inject({
      method: 'POST',
      url: '/notes/sync',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 2, deviceId: deviceB, notes: [deviceBNote] },
    });
    const staleA = { ...first, body: 'cihaz a', revision: 2, deviceId: deviceA, updatedAt: 21 };
    const conflicted = await app.inject({
      method: 'POST',
      url: '/notes/sync',
      headers: { authorization: `Bearer ${token}` },
      payload: { schema_version: 2, deviceId: deviceA, notes: [staleA] },
    });
    expect(conflicted.statusCode).toBe(200);
    expect(conflicted.json().conflicts.length).toBeGreaterThan(0);
    expect(conflicted.json().notes.some((note: { body: string }) => note.body === 'cihaz b')).toBe(true);
  });

  it('başkasının notunu göstermez', async () => {
    const { app } = await setup();
    const first = await app.inject({
      method: 'POST',
      url: '/auth/register/email',
      payload: registerBody('owner', deviceA),
    });
    const second = await app.inject({
      method: 'POST',
      url: '/auth/register/email',
      payload: registerBody('other', deviceB),
    });
    const ownerToken = first.json().tokens.accessToken as string;
    const otherToken = second.json().tokens.accessToken as string;
    await app.inject({
      method: 'POST',
      url: '/notes/sync',
      headers: { authorization: `Bearer ${ownerToken}` },
      payload: {
        schema_version: 2,
        deviceId: deviceA,
        notes: [migrateVaultNote({ schema_version: 1, id: 'secret-1', body: 'yalnızca sahip' })],
      },
    });
    const listed = await app.inject({
      method: 'GET',
      url: '/notes',
      headers: { authorization: `Bearer ${otherToken}` },
    });
    expect(listed.statusCode).toBe(200);
    expect(listed.json().notes).toEqual([]);
  });

  it('hesap anonimleşince sunucu notları silinir', async () => {
    const { app, identity, notesStore } = await setup();
    const registered = await app.inject({
      method: 'POST',
      url: '/auth/register/email',
      payload: registerBody('wipe', deviceA),
    });
    const token = registered.json().tokens.accessToken as string;
    const userId = registered.json().profile.id as string;
    await app.inject({
      method: 'POST',
      url: '/notes/sync',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: 2,
        deviceId: deviceA,
        notes: [migrateVaultNote({ schema_version: 1, id: 'wipe-1', body: 'silinecek not' })],
      },
    });
    expect(notesStore.listByOwner(userId)).toHaveLength(1);
    const user = identity.store.getUserById(userId);
    if (!user) throw new Error('user missing');
    identity.store.updateUser({
      ...user,
      status: 'pending_deletion',
      deletionRequestedAt: Date.now() - 31 * 24 * 60 * 60 * 1000,
    });
    await identity.anonymizeDueAccounts();
    expect(notesStore.listByOwner(userId)).toHaveLength(0);
  });

  it('3D not içeriği denetim kaydına yazılmaz', async () => {
    const { app, audit } = await setup();
    const registered = await app.inject({
      method: 'POST',
      url: '/auth/register/email',
      payload: registerBody('audit3d', deviceA),
    });
    const token = registered.json().tokens.accessToken as string;
    const secret = 'gizli 3d cizim metni';
    await app.inject({
      method: 'POST',
      url: '/notes/sync',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        schema_version: 2,
        deviceId: deviceA,
        notes: [
          migrateVaultNote({
            schema_version: 2,
            id: 'sketch-1',
            title: 'Çekirdek',
            body: secret,
            tags: ['modelSketch', 'encrypted'],
          }),
        ],
      },
    });
    expect(JSON.stringify(audit.list())).not.toContain(secret);
  });
});
