CREATE TABLE "study_summaries" (
    "id" TEXT NOT NULL,
    "owner_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "page_count" INTEGER NOT NULL,
    "body" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "study_summaries_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "study_summaries_owner_id_idx" ON "study_summaries" ("owner_id");

CREATE TABLE "study_cards" (
    "id" TEXT NOT NULL,
    "owner_id" TEXT NOT NULL,
    "summary_id" TEXT NOT NULL,
    "prompt" TEXT NOT NULL,
    "answer" TEXT NOT NULL,
    "page" INTEGER NOT NULL,
    "interval_days" INTEGER NOT NULL,
    "due_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "study_cards_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "study_cards_owner_id_idx" ON "study_cards" ("owner_id");
