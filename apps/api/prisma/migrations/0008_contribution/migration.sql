CREATE TABLE "contribution_quarantine" (
    "id" TEXT NOT NULL,
    "owner_id" TEXT NOT NULL,
    "personal_file_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "source_url" TEXT NOT NULL,
    "license" TEXT NOT NULL,
    "doi" TEXT,
    "pmid" TEXT,
    "status" TEXT NOT NULL,
    "decision" TEXT,
    "reason" TEXT,
    "problems" TEXT NOT NULL DEFAULT '',
    "cards" TEXT NOT NULL DEFAULT '[]',
    "pool_record_ids" TEXT NOT NULL DEFAULT '[]',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "contribution_quarantine_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "contribution_quarantine_owner_id_idx" ON "contribution_quarantine" ("owner_id");
CREATE INDEX "contribution_quarantine_personal_file_id_idx" ON "contribution_quarantine" ("personal_file_id");
