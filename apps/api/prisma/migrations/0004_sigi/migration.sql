CREATE TABLE "pool_records" (
    "id" TEXT NOT NULL,
    "schema_version" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "excerpt" TEXT NOT NULL,
    "doi" TEXT,
    "pmid" TEXT,
    "url" TEXT NOT NULL,
    "license" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "owner_id" TEXT,
    "retracted" BOOLEAN NOT NULL DEFAULT false,
    "flagged" BOOLEAN NOT NULL DEFAULT false,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "pool_records_pkey" PRIMARY KEY ("id")
);
