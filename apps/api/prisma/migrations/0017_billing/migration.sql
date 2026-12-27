CREATE TABLE IF NOT EXISTS "billing_subscriptions" (
  "user_id" TEXT NOT NULL,
  "plan" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "store" TEXT,
  "product_id" TEXT,
  "receipt" TEXT,
  "expires_at" TIMESTAMP(3),
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "billing_subscriptions_pkey" PRIMARY KEY ("user_id")
);
