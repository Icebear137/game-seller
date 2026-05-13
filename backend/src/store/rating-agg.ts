import type { PrismaService } from '../prisma/prisma.service';
import type { Prisma } from '@prisma/client';

export async function recomputeGameRatingAgg(
  prisma: PrismaService,
  gameId: string,
) {
  const gid = gameId.trim();
  if (!gid) return;

  const where: Prisma.ReviewWhereInput = { gameId: gid, isHidden: false };
  const [avgAgg, count, grouped] = await Promise.all([
    prisma.review.aggregate({ where, _avg: { rating: true } }),
    prisma.review.count({ where }),
    prisma.review.groupBy({
      by: ['rating'],
      where,
      _count: { _all: true },
    }),
  ]);

  const histogram = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } as Record<
    1 | 2 | 3 | 4 | 5,
    number
  >;
  for (const row of grouped) {
    const r = row.rating as 1 | 2 | 3 | 4 | 5;
    if (r >= 1 && r <= 5) histogram[r] = row._count._all;
  }

  await prisma.gameRatingAgg.upsert({
    where: { gameId: gid },
    create: {
      gameId: gid,
      avgRating: avgAgg._avg.rating ?? null,
      totalReviews: count,
      histogram,
    },
    update: {
      avgRating: avgAgg._avg.rating ?? null,
      totalReviews: count,
      histogram,
    },
  });
}
