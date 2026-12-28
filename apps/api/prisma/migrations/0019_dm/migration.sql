CREATE TABLE IF NOT EXISTS "dm_threads" (
    "id" TEXT NOT NULL,
    "user_low" TEXT NOT NULL,
    "user_high" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "requested_by" TEXT NOT NULL,
    "hidden" BOOLEAN NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "dm_threads_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "dm_messages" (
    "id" TEXT NOT NULL,
    "thread_id" TEXT NOT NULL,
    "from_id" TEXT NOT NULL,
    "iv" TEXT NOT NULL,
    "tag" TEXT NOT NULL,
    "cipher" TEXT NOT NULL,
    "reply_to_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "dm_messages_pkey" PRIMARY KEY ("id")
);
