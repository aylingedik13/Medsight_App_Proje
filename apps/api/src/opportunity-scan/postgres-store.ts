import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type pg from 'pg';
import {
  OPPORTUNITY_SCAN_SCHEMA_VERSION,
  opportunityScanCandidateSchema,
  opportunityScanSettingsSchema,
  opportunityScanStopReasons,
  type OpportunityScanCandidate,
} from '@medsight/shared';
import type { OpportunityScanStore } from './store.ts';

type CandidateRow = {
  id: string;
  fingerprint: string;
  channel: string;
  kind: string | null;
  title: string;
  summary: string;
  source_name: string;
  source_url: string;
  official_url: string;
  source_urls: string;
  country: string;
  online: boolean;
  fee_status: string;
  deadline_at: Date | null;
  published_at: Date;
  branch: string;
  department: string;
  lang: string;
  sponsored: boolean;
  labeled_sponsored: boolean;
  content_hash: string;
  status: string;
  reasons: string;
  expired: boolean;
};

type StateRow = {
  id: string;
  scans_per_day: number;
  daily_cap_usd: number;
  monthly_cap_usd: number;
  last_scan_at: Date | null;
  spent_today_usd: number;
  spent_month_usd: number;
  last_stop_reason: string | null;
  last_stop_detail: string | null;
  updated_at: Date;
};

const STATE_ID = 'default';

function parseJsonArray(value: string): string[] {
  const parsed: unknown = JSON.parse(value);
  if (!Array.isArray(parsed) || parsed.some((item) => typeof item !== 'string')) {
    throw new Error('Tarama kaydı okunamadı');
  }
  return parsed;
}

function candidateFromRow(row: CandidateRow): OpportunityScanCandidate {
  return opportunityScanCandidateSchema.parse({
    schema_version: OPPORTUNITY_SCAN_SCHEMA_VERSION,
    id: row.id,
    fingerprint: row.fingerprint,
    channel: row.channel,
    kind: row.kind,
    title: row.title,
    summary: row.summary,
    sourceName: row.source_name,
    sourceUrl: row.source_url,
    officialUrl: row.official_url,
    sourceUrls: parseJsonArray(row.source_urls),
    country: row.country,
    online: row.online,
    feeStatus: row.fee_status,
    deadlineAt: row.deadline_at ? row.deadline_at.toISOString() : null,
    publishedAt: row.published_at.toISOString(),
    branch: row.branch,
    department: row.department,
    lang: row.lang,
    sponsored: row.sponsored,
    labeledSponsored: row.labeled_sponsored,
    contentHash: row.content_hash,
    status: row.status,
    reasons: parseJsonArray(row.reasons),
    expired: row.expired,
  });
}

function isStopReason(value: string): value is (typeof opportunityScanStopReasons)[number] {
  return (opportunityScanStopReasons as readonly string[]).includes(value);
}

export async function ensureOpportunityScanSchema(pool: pg.Pool): Promise<void> {
  const migrationPath = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    '../../prisma/migrations/0018_opportunity_scan/migration.sql',
  );
  const sql = await readFile(migrationPath, 'utf8');
  await pool.query(sql);
}

export async function listOpportunityScanCandidates(pool: pg.Pool): Promise<OpportunityScanCandidate[]> {
  const result = await pool.query<CandidateRow>('SELECT * FROM opportunity_scan_candidates');
  return result.rows.map(candidateFromRow);
}

export async function createPostgresOpportunityScanStore(pool: pg.Pool): Promise<OpportunityScanStore> {
  await ensureOpportunityScanSchema(pool);
  return {
    async listCandidates() {
      return listOpportunityScanCandidates(pool);
    },
    async upsertCandidates(items) {
      for (const item of items) {
        await pool.query(
          `INSERT INTO opportunity_scan_candidates (
            id, fingerprint, channel, kind, title, summary, source_name, source_url, official_url, source_urls,
            country, online, fee_status, deadline_at, published_at, branch, department, lang, sponsored,
            labeled_sponsored, content_hash, status, reasons, expired, updated_at
          ) VALUES (
            $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,
            $11,$12,$13,$14,$15,$16,$17,$18,$19,
            $20,$21,$22,$23,$24, CURRENT_TIMESTAMP
          )
          ON CONFLICT (fingerprint) DO UPDATE SET
            id = EXCLUDED.id,
            channel = EXCLUDED.channel,
            kind = EXCLUDED.kind,
            title = EXCLUDED.title,
            summary = EXCLUDED.summary,
            source_name = EXCLUDED.source_name,
            source_url = EXCLUDED.source_url,
            official_url = EXCLUDED.official_url,
            source_urls = EXCLUDED.source_urls,
            country = EXCLUDED.country,
            online = EXCLUDED.online,
            fee_status = EXCLUDED.fee_status,
            deadline_at = EXCLUDED.deadline_at,
            published_at = EXCLUDED.published_at,
            branch = EXCLUDED.branch,
            department = EXCLUDED.department,
            lang = EXCLUDED.lang,
            sponsored = EXCLUDED.sponsored,
            labeled_sponsored = EXCLUDED.labeled_sponsored,
            content_hash = EXCLUDED.content_hash,
            status = EXCLUDED.status,
            reasons = EXCLUDED.reasons,
            expired = EXCLUDED.expired,
            updated_at = CURRENT_TIMESTAMP`,
          [
            item.id,
            item.fingerprint,
            item.channel,
            item.kind,
            item.title,
            item.summary,
            item.sourceName,
            item.sourceUrl,
            item.officialUrl,
            JSON.stringify(item.sourceUrls),
            item.country,
            item.online,
            item.feeStatus,
            item.deadlineAt,
            item.publishedAt,
            item.branch,
            item.department,
            item.lang,
            item.sponsored,
            item.labeledSponsored,
            item.contentHash,
            item.status,
            JSON.stringify(item.reasons),
            item.expired,
          ],
        );
      }
    },
    async loadState() {
      const result = await pool.query<StateRow>('SELECT * FROM opportunity_scan_state WHERE id = $1', [STATE_ID]);
      const row = result.rows[0];
      if (!row) return null;
      const settings = opportunityScanSettingsSchema.parse({
        schema_version: OPPORTUNITY_SCAN_SCHEMA_VERSION,
        scansPerDay: row.scans_per_day,
        dailyCapUsd: row.daily_cap_usd,
        monthlyCapUsd: row.monthly_cap_usd,
      });
      const lastStop =
        row.last_stop_reason && row.last_stop_detail && isStopReason(row.last_stop_reason)
          ? { at: row.updated_at.getTime(), reason: row.last_stop_reason, detail: row.last_stop_detail }
          : null;
      return {
        settings,
        lastScanAt: row.last_scan_at ? row.last_scan_at.getTime() : null,
        spentTodayUsd: row.spent_today_usd,
        spentMonthUsd: row.spent_month_usd,
        lastStop,
      };
    },
    async saveState(state) {
      await pool.query(
        `INSERT INTO opportunity_scan_state (
          id, scans_per_day, daily_cap_usd, monthly_cap_usd, last_scan_at, spent_today_usd, spent_month_usd,
          last_stop_reason, last_stop_detail, updated_at
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9, CURRENT_TIMESTAMP)
        ON CONFLICT (id) DO UPDATE SET
          scans_per_day = EXCLUDED.scans_per_day,
          daily_cap_usd = EXCLUDED.daily_cap_usd,
          monthly_cap_usd = EXCLUDED.monthly_cap_usd,
          last_scan_at = EXCLUDED.last_scan_at,
          spent_today_usd = EXCLUDED.spent_today_usd,
          spent_month_usd = EXCLUDED.spent_month_usd,
          last_stop_reason = EXCLUDED.last_stop_reason,
          last_stop_detail = EXCLUDED.last_stop_detail,
          updated_at = CURRENT_TIMESTAMP`,
        [
          STATE_ID,
          state.settings.scansPerDay,
          state.settings.dailyCapUsd,
          state.settings.monthlyCapUsd,
          state.lastScanAt ? new Date(state.lastScanAt).toISOString() : null,
          state.spentTodayUsd,
          state.spentMonthUsd,
          state.lastStop?.reason ?? null,
          state.lastStop?.detail ?? null,
        ],
      );
    },
  };
}
