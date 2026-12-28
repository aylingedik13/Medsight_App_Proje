CREATE UNIQUE INDEX IF NOT EXISTS "dm_threads_pair_idx" ON "dm_threads" ("user_low", "user_high");

CREATE INDEX IF NOT EXISTS "dm_messages_thread_idx" ON "dm_messages" ("thread_id");

CREATE TABLE IF NOT EXISTS "dm_message_hides" (
    "message_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    CONSTRAINT "dm_message_hides_pkey" PRIMARY KEY ("message_id", "user_id")
);

CREATE TABLE IF NOT EXISTS "dm_blocks" (
    "owner_id" TEXT NOT NULL,
    "blocked_id" TEXT NOT NULL,
    CONSTRAINT "dm_blocks_pkey" PRIMARY KEY ("owner_id", "blocked_id")
);

CREATE TABLE IF NOT EXISTS "dm_restricts" (
    "owner_id" TEXT NOT NULL,
    "restricted_id" TEXT NOT NULL,
    CONSTRAINT "dm_restricts_pkey" PRIMARY KEY ("owner_id", "restricted_id")
);

CREATE TABLE IF NOT EXISTS "dm_mutes" (
    "user_id" TEXT NOT NULL,
    "thread_id" TEXT NOT NULL,
    CONSTRAINT "dm_mutes_pkey" PRIMARY KEY ("user_id", "thread_id")
);

CREATE TABLE IF NOT EXISTS "dm_reads" (
    "thread_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "read_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "dm_reads_pkey" PRIMARY KEY ("thread_id", "user_id")
);

CREATE TABLE IF NOT EXISTS "dm_reports" (
    "id" TEXT NOT NULL,
    "thread_id" TEXT NOT NULL,
    "message_id" TEXT,
    "reporter" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "dm_reports_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "dm_settings" (
    "user_id" TEXT NOT NULL,
    "read_receipts" BOOLEAN NOT NULL,
    "typing_indicator" BOOLEAN NOT NULL,
    "notifications" BOOLEAN NOT NULL,
    "hide_notification_content" BOOLEAN NOT NULL,
    CONSTRAINT "dm_settings_pkey" PRIMARY KEY ("user_id")
);
