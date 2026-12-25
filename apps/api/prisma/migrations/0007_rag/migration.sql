ALTER TABLE "pool_records" ADD COLUMN "source_kind" TEXT NOT NULL DEFAULT 'bilgi_karti';
ALTER TABLE "pool_records" ADD COLUMN "branch" TEXT NOT NULL DEFAULT 'nursing';
ALTER TABLE "pool_records" ADD COLUMN "journal" TEXT NOT NULL DEFAULT '';
ALTER TABLE "pool_records" ADD COLUMN "year" INTEGER NOT NULL DEFAULT 2020;
ALTER TABLE "pool_records" ADD COLUMN "metadata_only" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "pool_chunks" (
    "document_id" TEXT NOT NULL,
    "chunk_id" INTEGER NOT NULL,
    "schema_version" INTEGER NOT NULL,
    "scope" TEXT NOT NULL,
    "owner_id" TEXT,
    "status" TEXT NOT NULL,
    "branch" TEXT NOT NULL,
    "source_kind" TEXT NOT NULL,
    "source_url" TEXT NOT NULL,
    "license_note" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    CONSTRAINT "pool_chunks_pkey" PRIMARY KEY ("document_id", "chunk_id")
);

CREATE INDEX "pool_chunks_scope_status_idx" ON "pool_chunks" ("scope", "status");
CREATE INDEX "pool_chunks_owner_id_idx" ON "pool_chunks" ("owner_id");

CREATE TABLE "bulk_ingest_jobs" (
    "id" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "total" INTEGER NOT NULL,
    "done" INTEGER NOT NULL,
    "failed" INTEGER NOT NULL,
    "estimated_usd" DOUBLE PRECISION NOT NULL,
    "dry_run" BOOLEAN NOT NULL,
    "errors" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "bulk_ingest_jobs_pkey" PRIMARY KEY ("id")
);
