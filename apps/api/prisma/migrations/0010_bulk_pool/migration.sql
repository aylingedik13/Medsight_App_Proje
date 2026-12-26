ALTER TABLE "pool_records" ADD COLUMN "language" TEXT NOT NULL DEFAULT 'tr';
ALTER TABLE "pool_records" ADD COLUMN "trust_tier" TEXT NOT NULL DEFAULT 'akademik';
ALTER TABLE "pool_chunks" ADD COLUMN "language" TEXT NOT NULL DEFAULT 'tr';
ALTER TABLE "bulk_ingest_jobs" ADD COLUMN "spent_usd" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "bulk_ingest_jobs" ADD COLUMN "budget_usd" DOUBLE PRECISION NOT NULL DEFAULT 30;
ALTER TABLE "bulk_ingest_jobs" ADD COLUMN "license_hold" TEXT NOT NULL DEFAULT '[]';
ALTER TABLE "bulk_ingest_jobs" ADD COLUMN "processed_urls" TEXT NOT NULL DEFAULT '[]';
