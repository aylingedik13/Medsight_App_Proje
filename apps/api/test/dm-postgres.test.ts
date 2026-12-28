import { randomUUID } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import { DM_RETENTION_MS } from '@medsight/shared';
import { buildApp } from '../src/app.ts';
import { createDatabasePool } from '../src/db.ts';
import { createPostgresDmStore } from '../src/dm/postgres-store.ts';
import { createDmService } from '../src/dm/service.ts';
import { createFeedService } from '../src/feed/service.ts';
import { createMemoryStore } from '../src/identity/memory-store.ts';
import { createIdentityService } from '../src/identity/service.ts';
import { createMockSmsAdapter } from '../src/identity/sms.ts';
import { createMemoryAuditLog } from '../src/privacy/audit.ts';
import { createCostService } from '../src/privacy/cost-service.ts';
import { createMockFaceAdapter } from '../src/privacy/faces.ts';
import { createMockOcrAdapter } from '../src/privacy/ocr.ts';
import { createUploadStore } from '../src/privacy/uploads.ts';

const databaseUrl = process.env.DATABASE_URL ?? 'postgresql://medsight:medsight@localhost:5432/medsight';
const device = 'device-dm-pg-001';

function registerBody(overrides: Record<string, unknown> = {}) {
  return {
    email: `dm-pg-${randomUUID().slice(0, 8)}@example.com`,
    password: 'GucluParola1',
    username: `dmpg_${randomUUID().replaceAll('-', '').slice(0, 8)}`,
    displayName: 'Kalıcı Deneme',
    declaredRole: 'student',
    branch: 'nursing',
    adultConfirmed: true,
    deviceId: device,
    ...overrides,
  };
}

describe('özel mesaj Postgres kalıcılığı', () => {
  const pools: Array<ReturnType<typeof createDatabasePool>> = [];
  const apps: Array<Awaited<ReturnType<typeof buildApp>>> = [];
  const threadIds: string[] = [];
  const userIds: string[] = [];

  afterEach(async () => {
    const pool = pools[0];
    if (pool) {
      for (const threadId of threadIds) {
        await pool.query('DELETE FROM dm_message_hides WHERE message_id IN (SELECT id FROM dm_messages WHERE thread_id = $1)', [
          threadId,
        ]);
        await pool.query('DELETE FROM dm_messages WHERE thread_id = $1', [threadId]);
        await pool.query('DELETE FROM dm_reads WHERE thread_id = $1', [threadId]);
        await pool.query('DELETE FROM dm_mutes WHERE thread_id = $1', [threadId]);
        await pool.query('DELETE FROM dm_reports WHERE thread_id = $1', [threadId]);
        await pool.query('DELETE FROM dm_media WHERE thread_id = $1', [threadId]);
        await pool.query('DELETE FROM dm_threads WHERE id = $1', [threadId]);
      }
      for (const userId of userIds) {
        await pool.query('DELETE FROM dm_settings WHERE user_id = $1', [userId]);
        await pool.query('DELETE FROM dm_blocks WHERE owner_id = $1 OR blocked_id = $1', [userId]);
        await pool.query('DELETE FROM dm_restricts WHERE owner_id = $1 OR restricted_id = $1', [userId]);
      }
    }
    threadIds.length = 0;
    userIds.length = 0;
    await Promise.all(apps.splice(0).map((app) => app.close()));
    await Promise.all(pools.splice(0).map((pool) => pool.end()));
  });

  async function setup(now?: () => number) {
    const pool = createDatabasePool(databaseUrl);
    pools.push(pool);
    const store = await createPostgresDmStore(pool);
    const identity = createIdentityService(createMemoryStore(), createMockSmsAdapter(), now);
    const audit = createMemoryAuditLog();
    const feed = createFeedService({
      identity,
      uploads: createUploadStore(),
      ocr: createMockOcrAdapter(),
      faces: createMockFaceAdapter(),
      cost: createCostService({ appEnv: 'development', paidFeaturesEnabled: false, capUsd: 5 }),
      audit,
    });
    const dm = createDmService({
      identity,
      feed,
      audit,
      encryptionSecret: 'test-auth-secret-key',
      mediaEnabled: false,
      store,
      ...(now ? { now } : {}),
    });
    const app = await buildApp({
      pingDatabase: async () => true,
      pingRedis: async () => true,
      identity,
      feed,
      dm,
      audit,
      authSecret: 'test-auth-secret-key',
      ...(now ? { now } : {}),
    });
    apps.push(app);
    return { app, identity, dm, pool, store };
  }

  it('şifreli mesaj yeni süreçte de okunur ve düz metin tabloda yoktur', async () => {
    const { app, pool } = await setup();
    const firstBody = registerBody({ username: `dmpga_${randomUUID().replaceAll('-', '').slice(0, 6)}` });
    const secondBody = registerBody({
      username: `dmpgb_${randomUUID().replaceAll('-', '').slice(0, 6)}`,
      displayName: 'İkinci Kalıcı',
      deviceId: 'device-dm-pg-002',
    });
    const first = await app.inject({ method: 'POST', url: '/auth/register/email', payload: firstBody });
    const second = await app.inject({ method: 'POST', url: '/auth/register/email', payload: secondBody });
    userIds.push(first.json().profile.id as string, second.json().profile.id as string);
    const opened = await app.inject({
      method: 'POST',
      url: '/dm/open',
      headers: { authorization: `Bearer ${first.json().tokens.accessToken}` },
      payload: { schema_version: 1, username: secondBody.username, text: 'Kalici not metni' },
    });
    expect(opened.statusCode).toBe(201);
    const threadId = opened.json().threadId as string;
    threadIds.push(threadId);
    const rows = await pool.query<{ cipher: string }>('SELECT cipher FROM dm_messages WHERE thread_id = $1', [threadId]);
    expect(rows.rows).toHaveLength(1);
    expect(rows.rows[0]?.cipher.includes('Kalici')).toBe(false);

    const restarted = await createPostgresDmStore(pool);
    const messages = await restarted.listMessages(threadId);
    expect(messages).toHaveLength(1);
    expect(messages[0]?.blob.cipher.includes('Kalici')).toBe(false);
    const thread = await restarted.getThread(threadId);
    expect(thread?.status).toBe('request');
  });

  it('hesap silinince sohbet satırları veritabanından kalkar', async () => {
    let current = 20_000;
    const { app, identity, pool } = await setup(() => current);
    const firstBody = registerBody({ username: `dmpgc_${randomUUID().replaceAll('-', '').slice(0, 6)}` });
    const secondBody = registerBody({
      username: `dmpgd_${randomUUID().replaceAll('-', '').slice(0, 6)}`,
      displayName: 'Silinecek Eş',
      deviceId: 'device-dm-pg-003',
    });
    const first = await app.inject({ method: 'POST', url: '/auth/register/email', payload: firstBody });
    const second = await app.inject({ method: 'POST', url: '/auth/register/email', payload: secondBody });
    const userId = first.json().profile.id as string;
    userIds.push(userId, second.json().profile.id as string);
    const opened = await app.inject({
      method: 'POST',
      url: '/dm/open',
      headers: { authorization: `Bearer ${first.json().tokens.accessToken}` },
      payload: { schema_version: 1, username: secondBody.username, text: 'Silinecek sohbet' },
    });
    const threadId = opened.json().threadId as string;
    threadIds.push(threadId);
    await app.inject({
      method: 'POST',
      url: '/me/delete-request',
      headers: { authorization: `Bearer ${first.json().tokens.accessToken}` },
      payload: { confirmed: true, acknowledgeGraceDays: 30 },
    });
    current += 31 * 24 * 60 * 60 * 1000;
    await identity.anonymizeDueAccounts();
    const threads = await pool.query('SELECT id FROM dm_threads WHERE id = $1', [threadId]);
    const messages = await pool.query('SELECT id FROM dm_messages WHERE thread_id = $1', [threadId]);
    expect(threads.rowCount).toBe(0);
    expect(messages.rowCount).toBe(0);
  });

  it('24 aydan eski mesaj veritabanından silinir', async () => {
    const { app, dm, pool } = await setup();
    const firstBody = registerBody({ username: `dmpge_${randomUUID().replaceAll('-', '').slice(0, 6)}` });
    const secondBody = registerBody({
      username: `dmpgf_${randomUUID().replaceAll('-', '').slice(0, 6)}`,
      displayName: 'Saklama Eşi',
      deviceId: 'device-dm-pg-004',
    });
    const first = await app.inject({ method: 'POST', url: '/auth/register/email', payload: firstBody });
    const second = await app.inject({ method: 'POST', url: '/auth/register/email', payload: secondBody });
    userIds.push(first.json().profile.id as string, second.json().profile.id as string);
    const opened = await app.inject({
      method: 'POST',
      url: '/dm/open',
      headers: { authorization: `Bearer ${first.json().tokens.accessToken}` },
      payload: { schema_version: 1, username: secondBody.username, text: 'Eski saklama notu' },
    });
    const threadId = opened.json().threadId as string;
    threadIds.push(threadId);
    await pool.query('UPDATE dm_messages SET created_at = $1 WHERE thread_id = $2', [
      new Date(Date.now() - DM_RETENTION_MS - 1_000),
      threadId,
    ]);
    await dm.purgeExpired();
    const messages = await pool.query('SELECT id FROM dm_messages WHERE thread_id = $1', [threadId]);
    expect(messages.rowCount).toBe(0);
  });

  it('silme süresi dolunca girişte sohbet satırları veritabanından kalkar', async () => {
    let current = 30_000;
    const { app, pool } = await setup(() => current);
    const firstBody = registerBody({ username: `dmpgg_${randomUUID().replaceAll('-', '').slice(0, 6)}` });
    const secondBody = registerBody({
      username: `dmpgh_${randomUUID().replaceAll('-', '').slice(0, 6)}`,
      displayName: 'Giriş Eşi',
      deviceId: 'device-dm-pg-005',
    });
    const first = await app.inject({ method: 'POST', url: '/auth/register/email', payload: firstBody });
    const second = await app.inject({ method: 'POST', url: '/auth/register/email', payload: secondBody });
    const userId = first.json().profile.id as string;
    userIds.push(userId, second.json().profile.id as string);
    const opened = await app.inject({
      method: 'POST',
      url: '/dm/open',
      headers: { authorization: `Bearer ${first.json().tokens.accessToken}` },
      payload: { schema_version: 1, username: secondBody.username, text: 'Girişte silinecek sohbet' },
    });
    const threadId = opened.json().threadId as string;
    threadIds.push(threadId);
    await app.inject({
      method: 'POST',
      url: '/me/delete-request',
      headers: { authorization: `Bearer ${first.json().tokens.accessToken}` },
      payload: { confirmed: true, acknowledgeGraceDays: 30 },
    });
    current += 31 * 24 * 60 * 60 * 1000;
    const login = await app.inject({
      method: 'POST',
      url: '/auth/login/email',
      payload: { email: firstBody.email, password: firstBody.password, deviceId: device },
    });
    expect(login.statusCode).toBe(401);
    const threads = await pool.query('SELECT id FROM dm_threads WHERE id = $1', [threadId]);
    const messages = await pool.query('SELECT id FROM dm_messages WHERE thread_id = $1', [threadId]);
    expect(threads.rowCount).toBe(0);
    expect(messages.rowCount).toBe(0);
  });

  it('engel kalkınca sohbet satırları ve mesajlar durur', async () => {
    const { app, pool } = await setup();
    const firstBody = registerBody({ username: `dmpgi_${randomUUID().replaceAll('-', '').slice(0, 6)}` });
    const secondBody = registerBody({
      username: `dmpgj_${randomUUID().replaceAll('-', '').slice(0, 6)}`,
      displayName: 'Engel Eşi',
      deviceId: 'device-dm-pg-006',
    });
    const first = await app.inject({ method: 'POST', url: '/auth/register/email', payload: firstBody });
    const second = await app.inject({ method: 'POST', url: '/auth/register/email', payload: secondBody });
    const firstId = first.json().profile.id as string;
    userIds.push(firstId, second.json().profile.id as string);
    await app.inject({
      method: 'POST',
      url: '/feed/follow',
      headers: { authorization: `Bearer ${first.json().tokens.accessToken}` },
      payload: { schema_version: 1, userId: second.json().profile.id },
    });
    await app.inject({
      method: 'POST',
      url: '/feed/follow',
      headers: { authorization: `Bearer ${second.json().tokens.accessToken}` },
      payload: { schema_version: 1, userId: firstId },
    });
    const opened = await app.inject({
      method: 'POST',
      url: '/dm/open',
      headers: { authorization: `Bearer ${first.json().tokens.accessToken}` },
      payload: { schema_version: 1, username: secondBody.username, text: 'Engel sonrası duran not' },
    });
    const threadId = opened.json().threadId as string;
    threadIds.push(threadId);
    await app.inject({
      method: 'POST',
      url: '/dm/block',
      headers: { authorization: `Bearer ${second.json().tokens.accessToken}` },
      payload: { schema_version: 1, userId: firstId },
    });
    const hidden = await app.inject({
      method: 'GET',
      url: '/dm/inbox',
      headers: { authorization: `Bearer ${second.json().tokens.accessToken}` },
    });
    expect(hidden.json().threads).toHaveLength(0);
    const blocks = await pool.query('SELECT blocked_id FROM dm_blocks WHERE owner_id = $1', [second.json().profile.id]);
    expect(blocks.rowCount).toBe(1);
    await app.inject({
      method: 'POST',
      url: '/dm/unblock',
      headers: { authorization: `Bearer ${second.json().tokens.accessToken}` },
      payload: { schema_version: 1, userId: firstId },
    });
    const remaining = await pool.query('SELECT blocked_id FROM dm_blocks WHERE owner_id = $1', [second.json().profile.id]);
    expect(remaining.rowCount).toBe(0);
    const restored = await app.inject({
      method: 'GET',
      url: `/dm/threads/${threadId}`,
      headers: { authorization: `Bearer ${second.json().tokens.accessToken}` },
    });
    expect(restored.statusCode).toBe(200);
    expect(restored.json().messages.some((item: { text: string }) => item.text === 'Engel sonrası duran not')).toBe(true);
  });
});
