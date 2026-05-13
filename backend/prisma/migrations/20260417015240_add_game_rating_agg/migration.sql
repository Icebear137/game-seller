-- CreateTable
CREATE TABLE "GameRatingAgg" (
    "id" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "avgRating" DOUBLE PRECISION,
    "totalReviews" INTEGER NOT NULL DEFAULT 0,
    "histogram" JSONB,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GameRatingAgg_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "GameRatingAgg_gameId_key" ON "GameRatingAgg"("gameId");

-- CreateIndex
CREATE INDEX "GameRatingAgg_avgRating_idx" ON "GameRatingAgg"("avgRating");

-- CreateIndex
CREATE INDEX "GameRatingAgg_totalReviews_idx" ON "GameRatingAgg"("totalReviews");

-- AddForeignKey
ALTER TABLE "GameRatingAgg" ADD CONSTRAINT "GameRatingAgg_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE CASCADE ON UPDATE CASCADE;
