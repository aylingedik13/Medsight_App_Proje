CREATE TABLE "user_notes" (
    "id" TEXT NOT NULL,
    "owner_id" TEXT NOT NULL,
    "schema_version" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "pinned" BOOLEAN NOT NULL DEFAULT false,
    "tags" TEXT NOT NULL,
    "revision" INTEGER NOT NULL,
    "device_id" TEXT NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "conflict_of" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "user_notes_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "user_notes_owner_id_idx" ON "user_notes"("owner_id");
