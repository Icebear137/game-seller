-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "NotificationType" ADD VALUE 'ORDER_PAID';
ALTER TYPE "NotificationType" ADD VALUE 'ORDER_FAILED';
ALTER TYPE "NotificationType" ADD VALUE 'REVIEW_HIDDEN';
ALTER TYPE "NotificationType" ADD VALUE 'REVIEW_VISIBLE';
ALTER TYPE "NotificationType" ADD VALUE 'WISHLIST_OUT_OF_STOCK';
ALTER TYPE "NotificationType" ADD VALUE 'WISHLIST_BACK_IN_STOCK';
ALTER TYPE "NotificationType" ADD VALUE 'COUPON_EXPIRING_SOON';
