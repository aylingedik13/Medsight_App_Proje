import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { DmSettings } from '@medsight/shared';
import type pg from 'pg';
import type { DmMediaRecord, DmMessageRecord, DmReportRecord, DmStore, DmThreadRecord } from './store.ts';

type ThreadRow = {
  id: string;
  user_low: string;
  user_high: string;
  status: string;
  requested_by: string;
  hidden: boolean;
  created_at: Date;
};

type MessageRow = {
  id: string;
  thread_id: string;
  from_id: string;
  iv: string;
  tag: string;
  cipher: string;
  reply_to_id: string | null;
  created_at: Date;
};

function threadFromRow(row: ThreadRow): DmThreadRecord {
  return {
    id: row.id,
    userLow: row.user_low,
    userHigh: row.user_high,
    status: row.status === 'open' ? 'open' : 'request',
    requestedBy: row.requested_by,
    hidden: row.hidden,
    createdAt: row.created_at.getTime(),
  };
}

async function ensureDmSchema(pool: pg.Pool) {
  const root = path.dirname(fileURLToPath(import.meta.url));
  for (const name of ['0019_dm', '0020_dm_state', '0021_dm_media']) {
    const sql = await readFile(path.join(root, '../../prisma/migrations', name, 'migration.sql'), 'utf8');
    await pool.query(sql);
  }
}

export async function createPostgresDmStore(pool: pg.Pool): Promise<DmStore> {
  await ensureDmSchema(pool);

  async function hidesFor(messageIds: string[]): Promise<Map<string, string[]>> {
    const map = new Map<string, string[]>();
    if (messageIds.length === 0) return map;
    const result = await pool.query<{ message_id: string; user_id: string }>(
      'SELECT message_id, user_id FROM dm_message_hides WHERE message_id = ANY($1::text[])',
      [messageIds],
    );
    for (const row of result.rows) {
      const list = map.get(row.message_id) ?? [];
      list.push(row.user_id);
      map.set(row.message_id, list);
    }
    return map;
  }

  function messageFromRow(row: MessageRow, deletedFor: string[]): DmMessageRecord {
    return {
      id: row.id,
      threadId: row.thread_id,
      fromId: row.from_id,
      blob: { iv: row.iv, tag: row.tag, cipher: row.cipher },
      replyToId: row.reply_to_id,
      createdAt: row.created_at.getTime(),
      deletedFor,
    };
  }

  return {
    async listThreads() {
      const result = await pool.query<ThreadRow>('SELECT * FROM dm_threads');
      return result.rows.map(threadFromRow);
    },
    async getThread(id) {
      const result = await pool.query<ThreadRow>('SELECT * FROM dm_threads WHERE id = $1', [id]);
      const row = result.rows[0];
      return row ? threadFromRow(row) : undefined;
    },
    async getThreadByPair(userLow, userHigh) {
      const low = userLow < userHigh ? userLow : userHigh;
      const high = userLow < userHigh ? userHigh : userLow;
      const result = await pool.query<ThreadRow>('SELECT * FROM dm_threads WHERE user_low = $1 AND user_high = $2', [
        low,
        high,
      ]);
      const row = result.rows[0];
      return row ? threadFromRow(row) : undefined;
    },
    async saveThread(thread) {
      await pool.query(
        `INSERT INTO dm_threads (id, user_low, user_high, status, requested_by, hidden, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7)
         ON CONFLICT (id) DO UPDATE SET
           status = EXCLUDED.status,
           requested_by = EXCLUDED.requested_by,
           hidden = EXCLUDED.hidden`,
        [
          thread.id,
          thread.userLow,
          thread.userHigh,
          thread.status,
          thread.requestedBy,
          thread.hidden,
          new Date(thread.createdAt),
        ],
      );
    },
    async deleteThread(id) {
      await pool.query('DELETE FROM dm_message_hides WHERE message_id IN (SELECT id FROM dm_messages WHERE thread_id = $1)', [
        id,
      ]);
      await pool.query('DELETE FROM dm_messages WHERE thread_id = $1', [id]);
      await pool.query('DELETE FROM dm_reads WHERE thread_id = $1', [id]);
      await pool.query('DELETE FROM dm_mutes WHERE thread_id = $1', [id]);
      await pool.query('DELETE FROM dm_reports WHERE thread_id = $1', [id]);
      await pool.query('DELETE FROM dm_threads WHERE id = $1', [id]);
    },
    async listMessages(threadId) {
      const result = threadId
        ? await pool.query<MessageRow>('SELECT * FROM dm_messages WHERE thread_id = $1', [threadId])
        : await pool.query<MessageRow>('SELECT * FROM dm_messages');
      const hides = await hidesFor(result.rows.map((row) => row.id));
      return result.rows.map((row) => messageFromRow(row, hides.get(row.id) ?? []));
    },
    async getMessage(id) {
      const result = await pool.query<MessageRow>('SELECT * FROM dm_messages WHERE id = $1', [id]);
      const row = result.rows[0];
      if (!row) return undefined;
      const hides = await hidesFor([row.id]);
      return messageFromRow(row, hides.get(row.id) ?? []);
    },
    async saveMessage(message) {
      await pool.query(
        `INSERT INTO dm_messages (id, thread_id, from_id, iv, tag, cipher, reply_to_id, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         ON CONFLICT (id) DO UPDATE SET
           iv = EXCLUDED.iv,
           tag = EXCLUDED.tag,
           cipher = EXCLUDED.cipher,
           reply_to_id = EXCLUDED.reply_to_id`,
        [
          message.id,
          message.threadId,
          message.fromId,
          message.blob.iv,
          message.blob.tag,
          message.blob.cipher,
          message.replyToId,
          new Date(message.createdAt),
        ],
      );
    },
    async hideMessage(messageId, userId) {
      await pool.query(
        `INSERT INTO dm_message_hides (message_id, user_id) VALUES ($1,$2)
         ON CONFLICT (message_id, user_id) DO NOTHING`,
        [messageId, userId],
      );
    },
    async deleteMessagesBefore(cutoff) {
      const old = await pool.query<{ id: string }>('SELECT id FROM dm_messages WHERE created_at < $1', [new Date(cutoff)]);
      const ids = old.rows.map((row) => row.id);
      if (ids.length === 0) return;
      await pool.query('DELETE FROM dm_message_hides WHERE message_id = ANY($1::text[])', [ids]);
      await pool.query('DELETE FROM dm_messages WHERE id = ANY($1::text[])', [ids]);
    },
    async isMuted(userId, threadId) {
      const result = await pool.query('SELECT 1 FROM dm_mutes WHERE user_id = $1 AND thread_id = $2', [userId, threadId]);
      return (result.rowCount ?? 0) > 0;
    },
    async setMuted(userId, threadId, muted) {
      if (muted) {
        await pool.query(
          `INSERT INTO dm_mutes (user_id, thread_id) VALUES ($1,$2)
           ON CONFLICT (user_id, thread_id) DO NOTHING`,
          [userId, threadId],
        );
        return;
      }
      await pool.query('DELETE FROM dm_mutes WHERE user_id = $1 AND thread_id = $2', [userId, threadId]);
    },
    async isRestricted(ownerId, otherId) {
      const result = await pool.query('SELECT 1 FROM dm_restricts WHERE owner_id = $1 AND restricted_id = $2', [
        ownerId,
        otherId,
      ]);
      return (result.rowCount ?? 0) > 0;
    },
    async listRestricted(ownerId) {
      const result = await pool.query<{ restricted_id: string }>(
        'SELECT restricted_id FROM dm_restricts WHERE owner_id = $1',
        [ownerId],
      );
      return result.rows.map((row) => row.restricted_id);
    },
    async setRestricted(ownerId, otherId) {
      await pool.query(
        `INSERT INTO dm_restricts (owner_id, restricted_id) VALUES ($1,$2)
         ON CONFLICT (owner_id, restricted_id) DO NOTHING`,
        [ownerId, otherId],
      );
    },
    async isBlocked(ownerId, otherId) {
      const result = await pool.query('SELECT 1 FROM dm_blocks WHERE owner_id = $1 AND blocked_id = $2', [
        ownerId,
        otherId,
      ]);
      return (result.rowCount ?? 0) > 0;
    },
    async listBlocked(ownerId) {
      const result = await pool.query<{ blocked_id: string }>('SELECT blocked_id FROM dm_blocks WHERE owner_id = $1', [
        ownerId,
      ]);
      return result.rows.map((row) => row.blocked_id);
    },
    async setBlocked(ownerId, otherId) {
      await pool.query(
        `INSERT INTO dm_blocks (owner_id, blocked_id) VALUES ($1,$2)
         ON CONFLICT (owner_id, blocked_id) DO NOTHING`,
        [ownerId, otherId],
      );
    },
    async clearBlocked(ownerId, otherId) {
      await pool.query('DELETE FROM dm_blocks WHERE owner_id = $1 AND blocked_id = $2', [ownerId, otherId]);
    },
    async getReadAt(threadId, userId) {
      const result = await pool.query<{ read_at: Date }>('SELECT read_at FROM dm_reads WHERE thread_id = $1 AND user_id = $2', [
        threadId,
        userId,
      ]);
      return result.rows[0]?.read_at.getTime() ?? 0;
    },
    async setReadAt(threadId, userId, readAt) {
      await pool.query(
        `INSERT INTO dm_reads (thread_id, user_id, read_at) VALUES ($1,$2,$3)
         ON CONFLICT (thread_id, user_id) DO UPDATE SET read_at = EXCLUDED.read_at`,
        [threadId, userId, new Date(readAt)],
      );
    },
    async getSettings(userId) {
      const result = await pool.query<{
        read_receipts: boolean;
        typing_indicator: boolean;
        notifications: boolean;
        hide_notification_content: boolean;
      }>('SELECT * FROM dm_settings WHERE user_id = $1', [userId]);
      const row = result.rows[0];
      if (!row) return undefined;
      return {
        readReceipts: row.read_receipts,
        typingIndicator: row.typing_indicator,
        notifications: row.notifications,
        hideNotificationContent: row.hide_notification_content,
      };
    },
    async saveSettings(userId, value: Omit<DmSettings, 'schema_version'>) {
      await pool.query(
        `INSERT INTO dm_settings (user_id, read_receipts, typing_indicator, notifications, hide_notification_content)
         VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (user_id) DO UPDATE SET
           read_receipts = EXCLUDED.read_receipts,
           typing_indicator = EXCLUDED.typing_indicator,
           notifications = EXCLUDED.notifications,
           hide_notification_content = EXCLUDED.hide_notification_content`,
        [userId, value.readReceipts, value.typingIndicator, value.notifications, value.hideNotificationContent],
      );
    },
    async hasReport(reporter, threadId, messageId) {
      const result = await pool.query(
        `SELECT 1 FROM dm_reports
         WHERE reporter = $1 AND thread_id = $2 AND message_id IS NOT DISTINCT FROM $3`,
        [reporter, threadId, messageId],
      );
      return (result.rowCount ?? 0) > 0;
    },
    async saveReport(report: DmReportRecord) {
      await pool.query(
        `INSERT INTO dm_reports (id, thread_id, message_id, media_id, reporter, reason, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [
          report.id,
          report.threadId,
          report.messageId,
          report.mediaId,
          report.reporter,
          report.reason,
          new Date(report.createdAt),
        ],
      );
    },
    async listReports() {
      const result = await pool.query<{
        id: string;
        thread_id: string;
        message_id: string | null;
        media_id: string | null;
        reporter: string;
        reason: string;
        created_at: Date;
      }>('SELECT * FROM dm_reports');
      return result.rows.map((row) => ({
        id: row.id,
        threadId: row.thread_id,
        messageId: row.message_id,
        mediaId: row.media_id ?? null,
        reporter: row.reporter,
        reason: row.reason,
        createdAt: row.created_at.getTime(),
      }));
    },
    async getReport(id) {
      const result = await pool.query<{
        id: string;
        thread_id: string;
        message_id: string | null;
        media_id: string | null;
        reporter: string;
        reason: string;
        created_at: Date;
      }>('SELECT * FROM dm_reports WHERE id = $1', [id]);
      const row = result.rows[0];
      if (!row) return undefined;
      return {
        id: row.id,
        threadId: row.thread_id,
        messageId: row.message_id,
        mediaId: row.media_id ?? null,
        reporter: row.reporter,
        reason: row.reason,
        createdAt: row.created_at.getTime(),
      };
    },
    async listCiphertexts() {
      const result = await pool.query<{ cipher: string }>('SELECT cipher FROM dm_messages');
      return result.rows.map((row) => row.cipher);
    },
    async saveMedia(media: DmMediaRecord) {
      await pool.query(
        `INSERT INTO dm_media (id, owner_id, thread_id, filename, mime, status, iv, tag, cipher, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
         ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status`,
        [
          media.id,
          media.ownerId,
          media.threadId,
          media.filename,
          media.mime,
          media.status,
          media.blob.iv,
          media.blob.tag,
          media.blob.cipher,
          new Date(media.createdAt),
        ],
      );
    },
    async getMedia(id) {
      const result = await pool.query<{
        id: string;
        owner_id: string;
        thread_id: string;
        filename: string;
        mime: string;
        status: string;
        iv: string;
        tag: string;
        cipher: string;
        created_at: Date;
      }>('SELECT * FROM dm_media WHERE id = $1', [id]);
      const row = result.rows[0];
      if (!row) return undefined;
      const status =
        row.status === 'released' || row.status === 'rejected' || row.status === 'review' ? row.status : 'quarantine';
      return {
        id: row.id,
        ownerId: row.owner_id,
        threadId: row.thread_id,
        filename: row.filename,
        mime: row.mime,
        status,
        blob: { iv: row.iv, tag: row.tag, cipher: row.cipher },
        createdAt: row.created_at.getTime(),
      };
    },
    async countMediaSince(ownerId, since) {
      const result = await pool.query<{ count: string }>(
        'SELECT COUNT(*)::text AS count FROM dm_media WHERE owner_id = $1 AND created_at >= $2',
        [ownerId, new Date(since)],
      );
      return Number(result.rows[0]?.count ?? 0);
    },
    async deleteByOwner(userId) {
      const threads = await pool.query<{ id: string }>(
        'SELECT id FROM dm_threads WHERE user_low = $1 OR user_high = $1',
        [userId],
      );
      for (const thread of threads.rows) {
        await pool.query(
          'DELETE FROM dm_message_hides WHERE message_id IN (SELECT id FROM dm_messages WHERE thread_id = $1)',
          [thread.id],
        );
        await pool.query('DELETE FROM dm_messages WHERE thread_id = $1', [thread.id]);
        await pool.query('DELETE FROM dm_reads WHERE thread_id = $1', [thread.id]);
        await pool.query('DELETE FROM dm_mutes WHERE thread_id = $1', [thread.id]);
        await pool.query('DELETE FROM dm_reports WHERE thread_id = $1', [thread.id]);
        await pool.query('DELETE FROM dm_media WHERE thread_id = $1', [thread.id]);
        await pool.query('DELETE FROM dm_threads WHERE id = $1', [thread.id]);
      }
      await pool.query('DELETE FROM dm_settings WHERE user_id = $1', [userId]);
      await pool.query('DELETE FROM dm_mutes WHERE user_id = $1', [userId]);
      await pool.query('DELETE FROM dm_reads WHERE user_id = $1', [userId]);
      await pool.query('DELETE FROM dm_blocks WHERE owner_id = $1 OR blocked_id = $1', [userId]);
      await pool.query('DELETE FROM dm_restricts WHERE owner_id = $1 OR restricted_id = $1', [userId]);
      await pool.query('DELETE FROM dm_reports WHERE reporter = $1', [userId]);
      await pool.query('DELETE FROM dm_media WHERE owner_id = $1', [userId]);
      await pool.query('DELETE FROM dm_message_hides WHERE user_id = $1', [userId]);
    },
  };
}
