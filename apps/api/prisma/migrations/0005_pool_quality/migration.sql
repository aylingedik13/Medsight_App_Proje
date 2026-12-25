ALTER TABLE "pool_records" ADD COLUMN "origin" TEXT NOT NULL DEFAULT 'admin';
ALTER TABLE "pool_records" ADD COLUMN "quality_flags" TEXT NOT NULL DEFAULT '';
ALTER TABLE "pool_records" ADD COLUMN "review_note" TEXT;
ALTER TABLE "pool_records" ADD COLUMN "last_checked_at" TIMESTAMP(3);
