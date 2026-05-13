-- Backfill aggregates for existing data
INSERT INTO "GameRatingAgg" ("id", "gameId", "avgRating", "totalReviews", "histogram", "updatedAt")
SELECT
  gen_random_uuid()::text AS "id",
  r."gameId" AS "gameId",
  AVG(r."rating")::float8 AS "avgRating",
  COUNT(*)::int AS "totalReviews",
  jsonb_build_object(
    '1', SUM(CASE WHEN r."rating" = 1 THEN 1 ELSE 0 END),
    '2', SUM(CASE WHEN r."rating" = 2 THEN 1 ELSE 0 END),
    '3', SUM(CASE WHEN r."rating" = 3 THEN 1 ELSE 0 END),
    '4', SUM(CASE WHEN r."rating" = 4 THEN 1 ELSE 0 END),
    '5', SUM(CASE WHEN r."rating" = 5 THEN 1 ELSE 0 END)
  ) AS "histogram",
  NOW() AS "updatedAt"
FROM "Review" r
WHERE r."isHidden" = false
GROUP BY r."gameId"
ON CONFLICT ("gameId") DO UPDATE SET
  "avgRating" = EXCLUDED."avgRating",
  "totalReviews" = EXCLUDED."totalReviews",
  "histogram" = EXCLUDED."histogram",
  "updatedAt" = EXCLUDED."updatedAt";

-- Ensure every game has an aggregate row (even with 0 reviews)
INSERT INTO "GameRatingAgg" ("id", "gameId", "avgRating", "totalReviews", "histogram", "updatedAt")
SELECT
  gen_random_uuid()::text AS "id",
  g."id" AS "gameId",
  NULL::float8 AS "avgRating",
  0::int AS "totalReviews",
  jsonb_build_object('1', 0, '2', 0, '3', 0, '4', 0, '5', 0) AS "histogram",
  NOW() AS "updatedAt"
FROM "Game" g
ON CONFLICT ("gameId") DO NOTHING;

