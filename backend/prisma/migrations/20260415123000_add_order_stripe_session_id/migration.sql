ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "stripeSessionId" TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_indexes
    WHERE schemaname = 'public'
      AND indexname = 'Order_stripeSessionId_key'
  ) THEN
    CREATE UNIQUE INDEX "Order_stripeSessionId_key" ON "Order"("stripeSessionId");
  END IF;
END $$;

