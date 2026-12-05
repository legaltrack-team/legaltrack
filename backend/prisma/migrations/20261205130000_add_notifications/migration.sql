CREATE TYPE "notification_status" AS ENUM ('PENDING', 'SENT', 'SKIPPED', 'FAILED');

CREATE TABLE "notification_preferences" (
    "user_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "category" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "notification_preferences_pkey" PRIMARY KEY ("user_id", "category")
);

CREATE TABLE "notifications" (
    "id" UUID NOT NULL PRIMARY KEY,
    "user_id" UUID REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "channel" TEXT NOT NULL DEFAULT 'EMAIL',
    "template" TEXT NOT NULL,
    "payload" TEXT,
    "status" "notification_status" NOT NULL DEFAULT 'PENDING',
    "deduplication_key" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ(3),
    "sent_at" TIMESTAMPTZ(3),
    "dead_lettered_at" TIMESTAMPTZ(3)
);

CREATE UNIQUE INDEX "notifications_deduplication_key_key" ON "notifications"("deduplication_key");
CREATE INDEX "notifications_status_id_idx" ON "notifications"("status", "id");
CREATE INDEX "notifications_user_id_idx" ON "notifications"("user_id");
