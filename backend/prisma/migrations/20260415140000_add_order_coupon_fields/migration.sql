ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "subtotal" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "discountAmount" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "couponCode" TEXT;

-- Backfill: existing orders (if any)
UPDATE "Order"
SET "subtotal" = COALESCE("subtotal", "totalPrice"),
    "discountAmount" = COALESCE("discountAmount", 0)
WHERE "subtotal" = 0;

