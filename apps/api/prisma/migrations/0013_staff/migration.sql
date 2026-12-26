CREATE TABLE "staff_handover_items" (
    "id" TEXT NOT NULL,
    "owner_id" TEXT NOT NULL,
    "task" TEXT NOT NULL,
    "done" BOOLEAN NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "staff_handover_items_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "staff_handover_items_owner_id_idx" ON "staff_handover_items" ("owner_id");

CREATE TABLE "staff_colleague_posts" (
    "id" TEXT NOT NULL,
    "owner_id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "staff_colleague_posts_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "staff_colleague_posts_owner_id_idx" ON "staff_colleague_posts" ("owner_id");
