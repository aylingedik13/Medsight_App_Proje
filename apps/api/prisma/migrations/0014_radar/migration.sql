CREATE TABLE "radar_items" (
    "id" TEXT NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "source_name" TEXT NOT NULL,
    "source_url" TEXT NOT NULL,
    "published_at" TIMESTAMP(3) NOT NULL,
    "country" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "branch" TEXT NOT NULL,
    "lang" TEXT NOT NULL,
    "verified" BOOLEAN NOT NULL,
    "sponsored" BOOLEAN NOT NULL,
    "labeled_sponsored" BOOLEAN NOT NULL,
    "institution" TEXT,
    "deadline_at" TIMESTAMP(3),
    "time_zone" TEXT NOT NULL,

    CONSTRAINT "radar_items_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "radar_items_fingerprint_source_url_key" ON "radar_items"("fingerprint", "source_url");

CREATE TABLE "radar_prefs" (
    "owner_id" TEXT NOT NULL,
    "news_enabled" BOOLEAN NOT NULL,
    "opportunity_enabled" BOOLEAN NOT NULL,
    "notify_permission" TEXT NOT NULL,
    "calendar_permission" TEXT NOT NULL,

    CONSTRAINT "radar_prefs_pkey" PRIMARY KEY ("owner_id")
);

CREATE TABLE "radar_notify_log" (
    "owner_id" TEXT NOT NULL,
    "item_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "radar_notify_log_pkey" PRIMARY KEY ("owner_id", "item_id")
);

CREATE TABLE "radar_calendar_adds" (
    "owner_id" TEXT NOT NULL,
    "item_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "radar_calendar_adds_pkey" PRIMARY KEY ("owner_id", "item_id")
);
