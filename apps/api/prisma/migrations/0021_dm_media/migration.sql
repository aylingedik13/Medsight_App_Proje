CREATE TABLE IF NOT EXISTS "dm_media" (
    "id" TEXT NOT NULL,
    "owner_id" TEXT NOT NULL,
    "thread_id" TEXT NOT NULL,
    "filename" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "iv" TEXT NOT NULL,
    "tag" TEXT NOT NULL,
    "cipher" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "dm_media_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "dm_media_owner_created_idx" ON "dm_media" ("owner_id", "created_at");
CREATE INDEX IF NOT EXISTS "dm_media_thread_idx" ON "dm_media" ("thread_id");

ALTER TABLE "dm_reports" ADD COLUMN IF NOT EXISTS "media_id" TEXT;
