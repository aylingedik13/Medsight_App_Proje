CREATE TABLE "clinical_cases" (
    "id" TEXT NOT NULL,
    "schema_version" INTEGER NOT NULL,
    "current_version" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "branch" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "clinical_cases_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "case_sessions" (
    "id" TEXT NOT NULL,
    "owner_id" TEXT NOT NULL,
    "case_id" TEXT NOT NULL,
    "case_version" INTEGER NOT NULL,
    "node_id" TEXT NOT NULL,
    "completed" BOOLEAN NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "case_sessions_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "case_sessions_owner_id_idx" ON "case_sessions" ("owner_id");
