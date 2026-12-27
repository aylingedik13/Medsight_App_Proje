CREATE TABLE IF NOT EXISTS "opportunity_scan_candidates" (
  "id" TEXT NOT NULL,
  "fingerprint" TEXT NOT NULL,
  "channel" TEXT NOT NULL,
  "kind" TEXT,
  "title" TEXT NOT NULL,
  "summary" TEXT NOT NULL,
  "source_name" TEXT NOT NULL,
  "source_url" TEXT NOT NULL,
  "official_url" TEXT NOT NULL,
  "source_urls" TEXT NOT NULL,
  "country" TEXT NOT NULL,
  "online" BOOLEAN NOT NULL,
  "fee_status" TEXT NOT NULL,
  "deadline_at" TIMESTAMP(3),
  "published_at" TIMESTAMP(3) NOT NULL,
  "branch" TEXT NOT NULL,
  "department" TEXT NOT NULL,
  "lang" TEXT NOT NULL,
  "sponsored" BOOLEAN NOT NULL,
  "labeled_sponsored" BOOLEAN NOT NULL,
  "content_hash" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "reasons" TEXT NOT NULL,
  "expired" BOOLEAN NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "opportunity_scan_candidates_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "opportunity_scan_candidates_fingerprint_key"
  ON "opportunity_scan_candidates"("fingerprint");

CREATE TABLE IF NOT EXISTS "opportunity_scan_state" (
  "id" TEXT NOT NULL,
  "scans_per_day" INTEGER NOT NULL,
  "daily_cap_usd" DOUBLE PRECISION NOT NULL,
  "monthly_cap_usd" DOUBLE PRECISION NOT NULL,
  "last_scan_at" TIMESTAMP(3),
  "spent_today_usd" DOUBLE PRECISION NOT NULL,
  "spent_month_usd" DOUBLE PRECISION NOT NULL,
  "last_stop_reason" TEXT,
  "last_stop_detail" TEXT,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "opportunity_scan_state_pkey" PRIMARY KEY ("id")
);
