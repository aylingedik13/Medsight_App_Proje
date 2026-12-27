ALTER TABLE "user_accounts" ADD COLUMN IF NOT EXISTS "adult_confirmed" BOOLEAN NOT NULL DEFAULT true;

CREATE TABLE IF NOT EXISTS "market_listings" (
    "id" TEXT NOT NULL,
    "schema_version" INTEGER NOT NULL,
    "owner_id" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "condition" TEXT NOT NULL,
    "defect_note" TEXT NOT NULL DEFAULT '',
    "visibility" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "market_listings_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "market_messages" (
    "id" TEXT NOT NULL,
    "listing_id" TEXT NOT NULL,
    "from_id" TEXT NOT NULL,
    "to_id" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "market_messages_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "market_audit" (
    "id" TEXT NOT NULL,
    "actor_pseudonym" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "detail" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "market_audit_pkey" PRIMARY KEY ("id")
);
