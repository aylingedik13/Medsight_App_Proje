CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE "case_records" (
    "id" TEXT NOT NULL,
    "schema_version" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "case_records_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "case_records_schema_version_known" CHECK ("schema_version" = 1)
);

CREATE TABLE "note_records" (
    "id" TEXT NOT NULL,
    "schema_version" INTEGER NOT NULL,
    "body" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "note_records_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "note_records_schema_version_known" CHECK ("schema_version" = 1)
);

CREATE TABLE "summary_records" (
    "id" TEXT NOT NULL,
    "schema_version" INTEGER NOT NULL,
    "source_id" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "summary_records_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "summary_records_schema_version_known" CHECK ("schema_version" = 1)
);

CREATE TABLE "reference_records" (
    "id" TEXT NOT NULL,
    "schema_version" INTEGER NOT NULL,
    "citation" TEXT NOT NULL,
    "url" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "reference_records_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "reference_records_schema_version_known" CHECK ("schema_version" = 1)
);
