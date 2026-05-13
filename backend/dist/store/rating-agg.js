"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.recomputeGameRatingAgg = recomputeGameRatingAgg;
async function recomputeGameRatingAgg(prisma, gameId) {
    const gid = gameId.trim();
    if (!gid)
        return;
    const where = { gameId: gid, isHidden: false };
    const [avgAgg, count, grouped] = await Promise.all([
        prisma.review.aggregate({ where, _avg: { rating: true } }),
        prisma.review.count({ where }),
        prisma.review.groupBy({
            by: ['rating'],
            where,
            _count: { _all: true },
        }),
    ]);
    const histogram = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    for (const row of grouped) {
        const r = row.rating;
        if (r >= 1 && r <= 5)
            histogram[r] = row._count._all;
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
//# sourceMappingURL=rating-agg.js.map