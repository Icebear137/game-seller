-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'SYSTEM_BROADCAST';

-- AlterTable
ALTER TABLE "User" ADD COLUMN "notificationPrefs" JSONB;
