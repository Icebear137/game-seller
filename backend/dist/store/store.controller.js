"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.StoreController = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../prisma/prisma.service");
function storeGameListWhereSql(query, category, inStock, minRating, discountOnly, minPrice, maxPrice) {
    const parts = [client_1.Prisma.sql `g."status" = 'PUBLISHED'`];
    parts.push(client_1.Prisma.sql `(g."releaseAt" IS NULL OR g."releaseAt" <= NOW())`);
    if (inStock)
        parts.push(client_1.Prisma.sql `g."stock" > 0`);
    if (discountOnly)
        parts.push(client_1.Prisma.sql `(g."discountPrice" IS NOT NULL AND g."discountPrice" < g."price")`);
    if (minPrice !== null || maxPrice !== null) {
        const eff = client_1.Prisma.sql `(CASE WHEN g."discountPrice" IS NOT NULL AND g."discountPrice" < g."price" THEN g."discountPrice" ELSE g."price" END)`;
        if (minPrice !== null)
            parts.push(client_1.Prisma.sql `${eff} >= ${minPrice}`);
        if (maxPrice !== null)
            parts.push(client_1.Prisma.sql `${eff} <= ${maxPrice}`);
    }
    if (query) {
        const like = `%${query}%`;
        parts.push(client_1.Prisma.sql `(g."title" ILIKE ${like} OR g."slug" ILIKE ${like})`);
    }
    if (category) {
        parts.push(client_1.Prisma.sql `EXISTS (
      SELECT 1 FROM "GameCategory" gc
      INNER JOIN "Category" c ON c."id" = gc."categoryId"
      WHERE gc."gameId" = g."id" AND c."slug" = ${category}
    )`);
    }
    if (minRating !== null) {
        parts.push(client_1.Prisma.sql `COALESCE(a."avgRating", 0) >= ${minRating}`);
    }
    return client_1.Prisma.join(parts, ' AND ');
}
function storeGameOrderSql(sort) {
    switch (sort) {
        case 'priceAsc':
            return client_1.Prisma.sql `
        (CASE WHEN g."discountPrice" IS NOT NULL AND g."discountPrice" < g."price" THEN g."discountPrice" ELSE g."price" END) ASC,
        g."createdAt" DESC
      `;
        case 'priceDesc':
            return client_1.Prisma.sql `
        (CASE WHEN g."discountPrice" IS NOT NULL AND g."discountPrice" < g."price" THEN g."discountPrice" ELSE g."price" END) DESC,
        g."createdAt" DESC
      `;
        case 'discountDesc':
            return client_1.Prisma.sql `
        (
          CASE
            WHEN g."discountPrice" IS NOT NULL AND g."discountPrice" < g."price"
              THEN (g."price" - g."discountPrice") / NULLIF(g."price", 0)
            ELSE 0
          END
        ) DESC,
        g."createdAt" DESC
      `;
        case 'ratingDesc':
            return client_1.Prisma.sql `a."avgRating" DESC NULLS LAST, g."createdAt" DESC`;
        case 'ratingAsc':
            return client_1.Prisma.sql `a."avgRating" ASC NULLS LAST, g."createdAt" DESC`;
        case 'reviewsDesc':
            return client_1.Prisma.sql `a."totalReviews" DESC NULLS LAST, g."createdAt" DESC`;
        default:
            return client_1.Prisma.sql `g."createdAt" DESC`;
    }
}
let StoreController = class StoreController {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async mergeReviewSummaries(games) {
        const gameIds = games.map((g) => g.id);
        const byGameId = new Map();
        if (gameIds.length > 0) {
            const rows = await this.prisma.gameRatingAgg.findMany({
                where: { gameId: { in: gameIds } },
                select: {
                    gameId: true,
                    avgRating: true,
                    totalReviews: true,
                    histogram: true,
                },
            });
            for (const row of rows) {
                byGameId.set(row.gameId, {
                    avgRating: row.avgRating,
                    totalReviews: row.totalReviews,
                    histogram: row.histogram,
                });
            }
        }
        return games.map((g) => {
            const agg = byGameId.get(g.id);
            return {
                ...g,
                reviewSummary: agg
                    ? { avgRating: agg.avgRating, totalReviews: agg.totalReviews }
                    : { avgRating: null, totalReviews: 0 },
            };
        });
    }
    async listGames(q, categorySlug, inStockRaw, discountOnlyRaw, minPriceRaw, maxPriceRaw, takeRaw, skipRaw, sortRaw, minRatingRaw) {
        const now = new Date();
        const take = Math.min(Math.max(Number(takeRaw ?? 18) || 18, 1), 60);
        const skip = Math.max(Number(skipRaw ?? 0) || 0, 0);
        const query = q?.trim();
        const category = categorySlug?.trim();
        const inStock = inStockRaw === '1' || inStockRaw === 'true';
        const discountOnly = discountOnlyRaw === '1' || discountOnlyRaw === 'true';
        let minPrice = null;
        let maxPrice = null;
        const minP = Number(minPriceRaw);
        const maxP = Number(maxPriceRaw);
        if (Number.isFinite(minP) && minP > 0)
            minPrice = Math.floor(minP);
        if (Number.isFinite(maxP) && maxP > 0)
            maxPrice = Math.floor(maxP);
        if (minPrice !== null && maxPrice !== null && maxPrice < minPrice) {
            const t = minPrice;
            minPrice = maxPrice;
            maxPrice = t;
        }
        const sort = sortRaw === 'ratingDesc' ||
            sortRaw === 'ratingAsc' ||
            sortRaw === 'reviewsDesc' ||
            sortRaw === 'discountDesc' ||
            sortRaw === 'priceAsc' ||
            sortRaw === 'priceDesc'
            ? sortRaw
            : 'newest';
        let minRating = null;
        const mr = Number(minRatingRaw);
        if (Number.isFinite(mr) && mr >= 1 && mr <= 5) {
            minRating = Math.floor(mr);
        }
        const useSqlPath = sort !== 'newest' ||
            minRating !== null ||
            discountOnly ||
            minPrice !== null ||
            maxPrice !== null;
        if (!useSqlPath) {
            const where = {
                status: 'PUBLISHED',
                OR: [{ releaseAt: null }, { releaseAt: { lte: now } }],
                ...(inStock ? { stock: { gt: 0 } } : {}),
                ...(category
                    ? { categories: { some: { category: { slug: category } } } }
                    : {}),
                ...(query
                    ? {
                        OR: [
                            { title: { contains: query, mode: 'insensitive' } },
                            { slug: { contains: query, mode: 'insensitive' } },
                        ],
                    }
                    : {}),
            };
            const [games, total] = await Promise.all([
                this.prisma.game.findMany({
                    where,
                    orderBy: { createdAt: 'desc' },
                    take,
                    skip,
                    select: {
                        id: true,
                        title: true,
                        slug: true,
                        coverUrl: true,
                        price: true,
                        discountPrice: true,
                        stock: true,
                        releaseAt: true,
                        categories: {
                            select: {
                                category: { select: { id: true, name: true, slug: true } },
                            },
                        },
                    },
                }),
                this.prisma.game.count({ where }),
            ]);
            const gamesWithReviews = await this.mergeReviewSummaries(games);
            return { games: gamesWithReviews, page: { take, skip, total } };
        }
        const whereSql = storeGameListWhereSql(query, category, inStock, minRating, discountOnly, minPrice, maxPrice);
        const orderSql = storeGameOrderSql(sort);
        const [idRows, countRows] = await Promise.all([
            this.prisma.$queryRaw `
        SELECT g."id" FROM "Game" g
        LEFT JOIN "GameRatingAgg" a ON a."gameId" = g."id"
        WHERE ${whereSql}
        ORDER BY ${orderSql}
        LIMIT ${take} OFFSET ${skip}
      `,
            this.prisma.$queryRaw `
        SELECT COUNT(*)::bigint AS c FROM "Game" g
        LEFT JOIN "GameRatingAgg" a ON a."gameId" = g."id"
        WHERE ${whereSql}
      `,
        ]);
        const total = Number(countRows[0]?.c ?? 0n);
        const ids = idRows.map((r) => r.id);
        if (ids.length === 0) {
            return { games: [], page: { take, skip, total } };
        }
        const gamesUnordered = await this.prisma.game.findMany({
            where: { id: { in: ids } },
            select: {
                id: true,
                title: true,
                slug: true,
                coverUrl: true,
                price: true,
                discountPrice: true,
                stock: true,
                releaseAt: true,
                categories: {
                    select: {
                        category: { select: { id: true, name: true, slug: true } },
                    },
                },
            },
        });
        const orderMap = new Map(ids.map((id, i) => [id, i]));
        const games = [...gamesUnordered].sort((a, b) => (orderMap.get(a.id) ?? 0) - (orderMap.get(b.id) ?? 0));
        const gamesWithReviews = await this.mergeReviewSummaries(games);
        return { games: gamesWithReviews, page: { take, skip, total } };
    }
    async featuredDiscounts(takeRaw) {
        const take = Math.min(Math.max(Number(takeRaw ?? 6) || 6, 1), 24);
        const idRows = await this.prisma.$queryRaw `
      SELECT g."id"
      FROM "Game" g
      WHERE g."status" = 'PUBLISHED'
        AND (g."releaseAt" IS NULL OR g."releaseAt" <= NOW())
        AND g."discountPrice" IS NOT NULL
        AND g."discountPrice" < g."price"
      ORDER BY ((g."price" - g."discountPrice") / NULLIF(g."price", 0)) DESC, g."createdAt" DESC
      LIMIT ${take}
    `;
        const ids = idRows.map((r) => r.id);
        if (ids.length === 0)
            return { items: [] };
        const gamesUnordered = await this.prisma.game.findMany({
            where: { id: { in: ids } },
            select: {
                id: true,
                title: true,
                slug: true,
                coverUrl: true,
                price: true,
                discountPrice: true,
                stock: true,
                categories: {
                    select: {
                        category: { select: { id: true, name: true, slug: true } },
                    },
                },
            },
        });
        const orderMap = new Map(ids.map((id, i) => [id, i]));
        const games = [...gamesUnordered].sort((a, b) => (orderMap.get(a.id) ?? 0) - (orderMap.get(b.id) ?? 0));
        const items = await this.mergeReviewSummaries(games);
        return { items };
    }
    async featuredPopular(takeRaw) {
        const take = Math.min(Math.max(Number(takeRaw ?? 8) || 8, 1), 24);
        const rows = await this.prisma.$queryRaw `
      SELECT
        g."id" AS "id",
        COALESCE(p."cnt", 0)::int AS "purchaseCount"
      FROM "Game" g
      LEFT JOIN "GameRatingAgg" a ON a."gameId" = g."id"
      LEFT JOIN (
        SELECT oi."gameId" AS "gameId", COUNT(*)::int AS "cnt"
        FROM "OrderItem" oi
        INNER JOIN "Order" o ON o."id" = oi."orderId"
        WHERE o."status" = 'PAID'
        GROUP BY oi."gameId"
      ) p ON p."gameId" = g."id"
      WHERE g."status" = 'PUBLISHED'
        AND (g."releaseAt" IS NULL OR g."releaseAt" <= NOW())
      ORDER BY
        COALESCE(p."cnt", 0) DESC,
        COALESCE(a."avgRating", 0) DESC,
        COALESCE(a."totalReviews", 0) DESC,
        g."createdAt" DESC
      LIMIT ${take}
    `;
        const ids = rows.map((r) => r.id);
        if (ids.length === 0)
            return { items: [] };
        const gamesUnordered = await this.prisma.game.findMany({
            where: { id: { in: ids } },
            select: {
                id: true,
                title: true,
                slug: true,
                coverUrl: true,
                price: true,
                discountPrice: true,
                stock: true,
                categories: {
                    select: {
                        category: { select: { id: true, name: true, slug: true } },
                    },
                },
            },
        });
        const orderMap = new Map(ids.map((id, i) => [id, i]));
        const games = [...gamesUnordered].sort((a, b) => (orderMap.get(a.id) ?? 0) - (orderMap.get(b.id) ?? 0));
        const itemsBase = await this.mergeReviewSummaries(games);
        const purchaseById = new Map(rows.map((r) => [r.id, r.purchaseCount]));
        const items = itemsBase.map((g) => ({
            ...g,
            purchaseCount: purchaseById.get(g.id) ?? 0,
        }));
        return { items };
    }
    async upcoming(takeRaw) {
        const take = Math.min(Math.max(Number(takeRaw ?? 6) || 6, 1), 24);
        const rows = await this.prisma.game.findMany({
            where: { status: 'PUBLISHED', releaseAt: { gt: new Date() } },
            orderBy: { releaseAt: 'asc' },
            take,
            select: {
                id: true,
                title: true,
                slug: true,
                coverUrl: true,
                price: true,
                discountPrice: true,
                stock: true,
                releaseAt: true,
                categories: {
                    select: {
                        category: { select: { id: true, name: true, slug: true } },
                    },
                },
            },
        });
        const items = await this.mergeReviewSummaries(rows);
        return { items };
    }
    async listCategories() {
        const categories = await this.prisma.category.findMany({
            orderBy: { name: 'asc' },
            select: {
                id: true,
                name: true,
                slug: true,
                parentId: true,
                _count: { select: { games: true } },
            },
        });
        return { categories };
    }
    async gameDetail(slug) {
        const s = slug.trim();
        const game = await this.prisma.game.findFirst({
            where: { slug: s, status: 'PUBLISHED' },
            select: {
                id: true,
                title: true,
                slug: true,
                coverUrl: true,
                description: true,
                price: true,
                discountPrice: true,
                stock: true,
                status: true,
                createdAt: true,
                updatedAt: true,
                categories: {
                    select: {
                        category: { select: { id: true, name: true, slug: true } },
                    },
                },
            },
        });
        if (!game)
            return { message: 'Not found' };
        const agg = await this.prisma.gameRatingAgg.findUnique({
            where: { gameId: game.id },
            select: { avgRating: true, totalReviews: true, histogram: true },
        });
        return {
            game: {
                ...game,
                reviewSummary: {
                    avgRating: agg?.avgRating ?? null,
                    totalReviews: agg?.totalReviews ?? 0,
                    histogram: agg?.histogram ?? {
                        1: 0,
                        2: 0,
                        3: 0,
                        4: 0,
                        5: 0,
                    },
                },
            },
        };
    }
    async recommendations(slug, takeRaw) {
        const s = slug.trim();
        const take = Math.min(Math.max(Number(takeRaw ?? 6) || 6, 1), 18);
        const game = await this.prisma.game.findFirst({
            where: { slug: s, status: 'PUBLISHED' },
            select: { id: true },
        });
        if (!game)
            return { items: [] };
        const rows = await this.prisma.$queryRaw `
      WITH cats AS (
        SELECT gc."categoryId"
        FROM "GameCategory" gc
        WHERE gc."gameId" = ${game.id}
      )
      SELECT
        g."id" AS "id",
        COUNT(*)::int AS "overlap"
      FROM "Game" g
      INNER JOIN "GameCategory" gc2 ON gc2."gameId" = g."id"
      INNER JOIN cats ON cats."categoryId" = gc2."categoryId"
      LEFT JOIN "GameRatingAgg" a ON a."gameId" = g."id"
      WHERE g."status" = 'PUBLISHED' AND g."id" <> ${game.id}
      GROUP BY g."id", a."avgRating", a."totalReviews"
      ORDER BY
        COUNT(*) DESC,
        COALESCE(a."avgRating", 0) DESC,
        COALESCE(a."totalReviews", 0) DESC,
        g."createdAt" DESC
      LIMIT ${take}
    `;
        const ids = rows.map((r) => r.id);
        if (ids.length === 0) {
            const fallbackRows = await this.prisma.$queryRaw `
        SELECT g."id" AS "id"
        FROM "Game" g
        LEFT JOIN "GameRatingAgg" a ON a."gameId" = g."id"
        WHERE g."status" = 'PUBLISHED' AND g."id" <> ${game.id}
        ORDER BY
          COALESCE(a."totalReviews", 0) DESC,
          COALESCE(a."avgRating", 0) DESC,
          g."createdAt" DESC
        LIMIT ${take}
      `;
            const fallbackIds = fallbackRows.map((r) => r.id);
            if (fallbackIds.length === 0)
                return { items: [] };
            const gamesUnordered = await this.prisma.game.findMany({
                where: { id: { in: fallbackIds } },
                select: {
                    id: true,
                    title: true,
                    slug: true,
                    coverUrl: true,
                    price: true,
                    discountPrice: true,
                    stock: true,
                    categories: {
                        select: {
                            category: { select: { id: true, name: true, slug: true } },
                        },
                    },
                },
            });
            const orderMap = new Map(fallbackIds.map((id, i) => [id, i]));
            const games = [...gamesUnordered].sort((a, b) => (orderMap.get(a.id) ?? 0) - (orderMap.get(b.id) ?? 0));
            const items = await this.mergeReviewSummaries(games);
            return { items };
        }
        const gamesUnordered = await this.prisma.game.findMany({
            where: { id: { in: ids } },
            select: {
                id: true,
                title: true,
                slug: true,
                coverUrl: true,
                price: true,
                discountPrice: true,
                stock: true,
                categories: {
                    select: {
                        category: { select: { id: true, name: true, slug: true } },
                    },
                },
            },
        });
        const orderMap = new Map(ids.map((id, i) => [id, i]));
        const games = [...gamesUnordered].sort((a, b) => (orderMap.get(a.id) ?? 0) - (orderMap.get(b.id) ?? 0));
        const items = await this.mergeReviewSummaries(games);
        return { items };
    }
    async listReviews(slug, takeRaw, skipRaw, sort, starsRaw, hasContentRaw) {
        const s = slug.trim();
        const take = Math.min(Math.max(Number(takeRaw ?? 10) || 10, 1), 50);
        const skip = Math.max(Number(skipRaw ?? 0) || 0, 0);
        const stars = Number(starsRaw);
        const starsFilter = Number.isFinite(stars) && stars >= 1 && stars <= 5
            ? Math.floor(stars)
            : null;
        const game = await this.prisma.game.findFirst({
            where: { slug: s, status: 'PUBLISHED' },
            select: { id: true },
        });
        if (!game)
            return { message: 'Not found' };
        const where = {
            gameId: game.id,
            isHidden: false,
            ...(starsFilter ? { rating: starsFilter } : {}),
            ...(hasContentRaw === '1' || hasContentRaw === 'true'
                ? { content: { not: null } }
                : {}),
        };
        const orderBy = sort === 'ratingAsc'
            ? { rating: 'asc' }
            : sort === 'ratingDesc'
                ? { rating: 'desc' }
                : sort === 'helpfulDesc'
                    ? { helpfulVotes: { _count: 'desc' } }
                    : { createdAt: 'desc' };
        const [items, total] = await Promise.all([
            this.prisma.review.findMany({
                where,
                orderBy: sort === 'helpfulDesc'
                    ? [{ helpfulVotes: { _count: 'desc' } }, { createdAt: 'desc' }]
                    : orderBy,
                take,
                skip,
                select: {
                    id: true,
                    userId: true,
                    rating: true,
                    content: true,
                    _count: { select: { helpfulVotes: true } },
                    createdAt: true,
                    updatedAt: true,
                    user: { select: { id: true, name: true, image: true } },
                },
            }),
            this.prisma.review.count({ where }),
        ]);
        const userIds = Array.from(new Set(items.map((i) => i.userId))).filter(Boolean);
        const purchasedByUserId = new Set();
        if (userIds.length > 0) {
            const purchasedRows = await this.prisma.orderItem.findMany({
                where: {
                    gameId: game.id,
                    order: { status: 'PAID', userId: { in: userIds } },
                },
                select: { order: { select: { userId: true } } },
            });
            for (const row of purchasedRows) {
                if (row.order?.userId)
                    purchasedByUserId.add(row.order.userId);
            }
        }
        return {
            items: items.map((i) => ({
                id: i.id,
                rating: i.rating,
                content: i.content,
                helpfulCount: i._count.helpfulVotes,
                isVerifiedPurchase: purchasedByUserId.has(i.userId),
                createdAt: i.createdAt,
                updatedAt: i.updatedAt,
                user: i.user,
            })),
            page: { take, skip, total },
        };
    }
    async reviewSummary(slug) {
        const s = slug.trim();
        const game = await this.prisma.game.findFirst({
            where: { slug: s, status: 'PUBLISHED' },
            select: { id: true },
        });
        if (!game)
            return { message: 'Not found' };
        const agg = await this.prisma.gameRatingAgg.findUnique({
            where: { gameId: game.id },
            select: { avgRating: true, totalReviews: true, histogram: true },
        });
        return {
            avgRating: agg?.avgRating ?? null,
            totalReviews: agg?.totalReviews ?? 0,
            histogram: agg?.histogram ?? {
                1: 0,
                2: 0,
                3: 0,
                4: 0,
                5: 0,
            },
        };
    }
};
exports.StoreController = StoreController;
__decorate([
    (0, common_1.Get)('games'),
    __param(0, (0, common_1.Query)('q')),
    __param(1, (0, common_1.Query)('category')),
    __param(2, (0, common_1.Query)('inStock')),
    __param(3, (0, common_1.Query)('discountOnly')),
    __param(4, (0, common_1.Query)('minPrice')),
    __param(5, (0, common_1.Query)('maxPrice')),
    __param(6, (0, common_1.Query)('take')),
    __param(7, (0, common_1.Query)('skip')),
    __param(8, (0, common_1.Query)('sort')),
    __param(9, (0, common_1.Query)('minRating')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, String, String, String, String, String, String, String]),
    __metadata("design:returntype", Promise)
], StoreController.prototype, "listGames", null);
__decorate([
    (0, common_1.Get)('featured/discounts'),
    __param(0, (0, common_1.Query)('take')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], StoreController.prototype, "featuredDiscounts", null);
__decorate([
    (0, common_1.Get)('featured/popular'),
    __param(0, (0, common_1.Query)('take')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], StoreController.prototype, "featuredPopular", null);
__decorate([
    (0, common_1.Get)('upcoming'),
    __param(0, (0, common_1.Query)('take')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], StoreController.prototype, "upcoming", null);
__decorate([
    (0, common_1.Get)('categories'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], StoreController.prototype, "listCategories", null);
__decorate([
    (0, common_1.Get)('games/:slug'),
    __param(0, (0, common_1.Param)('slug')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], StoreController.prototype, "gameDetail", null);
__decorate([
    (0, common_1.Get)('games/:slug/recommendations'),
    __param(0, (0, common_1.Param)('slug')),
    __param(1, (0, common_1.Query)('take')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], StoreController.prototype, "recommendations", null);
__decorate([
    (0, common_1.Get)('games/:slug/reviews'),
    __param(0, (0, common_1.Param)('slug')),
    __param(1, (0, common_1.Query)('take')),
    __param(2, (0, common_1.Query)('skip')),
    __param(3, (0, common_1.Query)('sort')),
    __param(4, (0, common_1.Query)('stars')),
    __param(5, (0, common_1.Query)('hasContent')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, String, String, String]),
    __metadata("design:returntype", Promise)
], StoreController.prototype, "listReviews", null);
__decorate([
    (0, common_1.Get)('games/:slug/review-summary'),
    __param(0, (0, common_1.Param)('slug')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], StoreController.prototype, "reviewSummary", null);
exports.StoreController = StoreController = __decorate([
    (0, common_1.Controller)('store'),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], StoreController);
//# sourceMappingURL=store.controller.js.map