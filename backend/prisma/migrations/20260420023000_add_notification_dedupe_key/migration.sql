-- Add dedupeKey for notification deduplication

ALTER TABLE "Notification" ADD COLUMN "dedupeKey" TEXT;

-- Unique index allows multiple NULLs (PostgreSQL)
CREATE UNIQUE INDEX "Notification_dedupeKey_key" ON "Notification"("dedupeKey");

