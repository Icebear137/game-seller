import { Controller, Get, Param, Query } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

type StoreGameSort =
  | 'newest'
  | 'ratingDesc'
  | 'ratingAsc'
  | 'reviewsDesc'
  | 'discountDesc'
  | 'priceAsc'
  | 'priceDesc';

function storeGameListWhereSql(
  query: string | undefined,
  category: string | undefined,
  inStock: boolean,
  minRating: number | null,
  discountOnly: boolean,
  minPrice: number | null,
  maxPrice: number | null,
): Prisma.Sql {
  const parts: Prisma.Sql[] = [Prisma.sql`g."status" = 'PUBLISHED'`];
  parts.push(Prisma.sql`(g."releaseAt" IS NULL OR g."releaseAt" <= NOW())`);
  if (inStock) parts.push(Prisma.sql`g."stock" > 0`);
  if (discountOnly)
    parts.push(
      Prisma.sql`(g."discountPrice" IS NOT NULL AND g."discountPrice" < g."price")`,
    );
  if (minPrice !== null || maxPrice !== null) {
    const eff = Prisma.sql`(CASE WHEN g."discountPrice" IS NOT NULL AND g."discountPrice" < g."price" THEN g."discountPrice" ELSE g."price" END)`;
    if (minPrice !== null) parts.push(Prisma.sql`${eff} >= ${minPrice}`);
    if (maxPrice !== null) parts.push(Prisma.sql`${eff} <= ${maxPrice}`);
  }
  if (query) {
    const like = `%${query}%`;
    parts.push(Prisma.sql`(g."title" ILIKE ${like} OR g."slug" ILIKE ${like})`);
  }
  if (category) {
    parts.push(
      Prisma.sql`EXISTS (
      SELECT 1 FROM "GameCategory" gc
      INNER JOIN "Category" c ON c."id" = gc."categoryId"
      WHERE gc."gameId" = g."id" AND c."slug" = ${category}
    )`,
    );
  }
  if (minRating !== null) {
    parts.push(Prisma.sql`COALESCE(a."avgRating", 0) >= ${minRating}`);
  }
  return Prisma.join(parts, ' AND ');
}

function storeGameOrderSql(sort: StoreGameSort): Prisma.Sql {
  switch (sort) {
    case 'priceAsc':
      return Prisma.sql`
        (CASE WHEN g."discountPrice" IS NOT NULL AND g."discountPrice" < g."price" THEN g."discountPrice" ELSE g."price" END) ASC,
        g."createdAt" DESC
      `;
    case 'priceDesc':
      return Prisma.sql`
        (CASE WHEN g."discountPrice" IS NOT NULL AND g."discountPrice" < g."price" THEN g."discountPrice" ELSE g."price" END) DESC,
        g."createdAt" DESC
      `;
    case 'discountDesc':
      // tỉ lệ giảm = (price - effectivePrice)/price, ưu tiên % giảm cao.
      return Prisma.sql`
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
      return Prisma.sql`a."avgRating" DESC NULLS LAST, g."createdAt" DESC`;
    case 'ratingAsc':
      return Prisma.sql`a."avgRating" ASC NULLS LAST, g."createdAt" DESC`;
    case 'reviewsDesc':
      return Prisma.sql`a."totalReviews" DESC NULLS LAST, g."createdAt" DESC`;
    default:
      return Prisma.sql`g."createdAt" DESC`;
  }
}

@Controller('store')
export class StoreController {
  constructor(private readonly prisma: PrismaService) {}

  private async mergeReviewSummaries<
    T extends {
      id: string;
      title: string;
      slug: string;
      coverUrl: string | null;
      price: number;
      discountPrice: number | null;
      stock: number;
      categories: {
        category: { id: string; name: string; slug: string };
      }[];
    },
  >(games: T[]) {
    const gameIds = games.map((g) => g.id);
    const byGameId = new Map<
      string,
      { avgRating: number | null; totalReviews: number; histogram?: unknown }
    >();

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

  @Get('games')
  async listGames(
    @Query('q') q?: string,
    @Query('category') categorySlug?: string,
    @Query('inStock') inStockRaw?: string,
    @Query('discountOnly') discountOnlyRaw?: string,
    @Query('minPrice') minPriceRaw?: string,
    @Query('maxPrice') maxPriceRaw?: string,
    @Query('take') takeRaw?: string,
    @Query('skip') skipRaw?: string,
    @Query('sort') sortRaw?: string,
    @Query('minRating') minRatingRaw?: string,
  ) {
    const now = new Date();
    const take = Math.min(Math.max(Number(takeRaw ?? 18) || 18, 1), 60);
    const skip = Math.max(Number(skipRaw ?? 0) || 0, 0);
    const query = q?.trim();
    const category = categorySlug?.trim();
    const inStock = inStockRaw === '1' || inStockRaw === 'true';
    const discountOnly =
      discountOnlyRaw === '1' || discountOnlyRaw === 'true';

    let minPrice: number | null = null;
    let maxPrice: number | null = null;
    const minP = Number(minPriceRaw);
    const maxP = Number(maxPriceRaw);
    if (Number.isFinite(minP) && minP > 0) minPrice = Math.floor(minP);
    if (Number.isFinite(maxP) && maxP > 0) maxPrice = Math.floor(maxP);
    if (minPrice !== null && maxPrice !== null && maxPrice < minPrice) {
      const t = minPrice;
      minPrice = maxPrice;
      maxPrice = t;
    }

    const sort: StoreGameSort =
      sortRaw === 'ratingDesc' ||
      sortRaw === 'ratingAsc' ||
      sortRaw === 'reviewsDesc' ||
      sortRaw === 'discountDesc' ||
      sortRaw === 'priceAsc' ||
      sortRaw === 'priceDesc'
        ? sortRaw
        : 'newest';

    let minRating: number | null = null;
    const mr = Number(minRatingRaw);
    if (Number.isFinite(mr) && mr >= 1 && mr <= 5) {
      minRating = Math.floor(mr);
    }

    const useSqlPath =
      sort !== 'newest' ||
      minRating !== null ||
      discountOnly ||
      minPrice !== null ||
      maxPrice !== null;

    if (!useSqlPath) {
      const where: Prisma.GameWhereInput = {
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

    const whereSql = storeGameListWhereSql(
      query,
      category,
      inStock,
      minRating,
      discountOnly,
      minPrice,
      maxPrice,
    );
    const orderSql = storeGameOrderSql(sort);

    const [idRows, countRows] = await Promise.all([
      this.prisma.$queryRaw<{ id: string }[]>`
        SELECT g."id" FROM "Game" g
        LEFT JOIN "GameRatingAgg" a ON a."gameId" = g."id"
        WHERE ${whereSql}
        ORDER BY ${orderSql}
        LIMIT ${take} OFFSET ${skip}
      `,
      this.prisma.$queryRaw<{ c: bigint }[]>`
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
    const games = [...gamesUnordered].sort(
      (a, b) => (orderMap.get(a.id) ?? 0) - (orderMap.get(b.id) ?? 0),
    );

    const gamesWithReviews = await this.mergeReviewSummaries(games);
    return { games: gamesWithReviews, page: { take, skip, total } };
  }

  @Get('featured/discounts')
  async featuredDiscounts(@Query('take') takeRaw?: string) {
    const take = Math.min(Math.max(Number(takeRaw ?? 6) || 6, 1), 24);

    const idRows = await this.prisma.$queryRaw<{ id: string }[]>`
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
    if (ids.length === 0) return { items: [] };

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
    const games = [...gamesUnordered].sort(
      (a, b) => (orderMap.get(a.id) ?? 0) - (orderMap.get(b.id) ?? 0),
    );
    const items = await this.mergeReviewSummaries(games);
    return { items };
  }

  @Get('featured/popular')
  async featuredPopular(@Query('take') takeRaw?: string) {
    const take = Math.min(Math.max(Number(takeRaw ?? 8) || 8, 1), 24);

    const rows = await this.prisma.$queryRaw<
      { id: string; purchaseCount: number }[]
    >`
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
    if (ids.length === 0) return { items: [] };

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
    const games = [...gamesUnordered].sort(
      (a, b) => (orderMap.get(a.id) ?? 0) - (orderMap.get(b.id) ?? 0),
    );
    const itemsBase = await this.mergeReviewSummaries(games);
    const purchaseById = new Map(rows.map((r) => [r.id, r.purchaseCount]));
    const items = itemsBase.map((g) => ({
      ...g,
      purchaseCount: purchaseById.get(g.id) ?? 0,
    }));
    return { items };
  }

  @Get('upcoming')
  async upcoming(@Query('take') takeRaw?: string) {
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

  @Get('categories')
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

  @Get('games/:slug')
  async gameDetail(@Param('slug') slug: string) {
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
    if (!game) return { message: 'Not found' };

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
          histogram: (agg?.histogram as Record<
            1 | 2 | 3 | 4 | 5,
            number
          > | null) ?? {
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

  @Get('games/:slug/recommendations')
  async recommendations(
    @Param('slug') slug: string,
    @Query('take') takeRaw?: string,
  ) {
    const s = slug.trim();
    const take = Math.min(Math.max(Number(takeRaw ?? 6) || 6, 1), 18);

    const game = await this.prisma.game.findFirst({
      where: { slug: s, status: 'PUBLISHED' },
      select: { id: true },
    });
    if (!game) return { items: [] };

    const rows = await this.prisma.$queryRaw<{ id: string; overlap: number }[]>`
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
      // fallback: top-rated/reviewed games (excluding current)
      const fallbackRows = await this.prisma.$queryRaw<{ id: string }[]>`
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
      if (fallbackIds.length === 0) return { items: [] };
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
      const games = [...gamesUnordered].sort(
        (a, b) => (orderMap.get(a.id) ?? 0) - (orderMap.get(b.id) ?? 0),
      );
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
    const games = [...gamesUnordered].sort(
      (a, b) => (orderMap.get(a.id) ?? 0) - (orderMap.get(b.id) ?? 0),
    );
    const items = await this.mergeReviewSummaries(games);
    return { items };
  }

  @Get('games/:slug/reviews')
  async listReviews(
    @Param('slug') slug: string,
    @Query('take') takeRaw?: string,
    @Query('skip') skipRaw?: string,
    @Query('sort') sort?: 'newest' | 'ratingDesc' | 'ratingAsc' | 'helpfulDesc',
    @Query('stars') starsRaw?: string,
    @Query('hasContent') hasContentRaw?: string,
  ) {
    const s = slug.trim();
    const take = Math.min(Math.max(Number(takeRaw ?? 10) || 10, 1), 50);
    const skip = Math.max(Number(skipRaw ?? 0) || 0, 0);
    const stars = Number(starsRaw);
    const starsFilter =
      Number.isFinite(stars) && stars >= 1 && stars <= 5
        ? Math.floor(stars)
        : null;

    const game = await this.prisma.game.findFirst({
      where: { slug: s, status: 'PUBLISHED' },
      select: { id: true },
    });
    if (!game) return { message: 'Not found' };

    const where: Prisma.ReviewWhereInput = {
      gameId: game.id,
      isHidden: false,
      ...(starsFilter ? { rating: starsFilter } : {}),
      ...(hasContentRaw === '1' || hasContentRaw === 'true'
        ? { content: { not: null } }
        : {}),
    };

    const orderBy: Prisma.ReviewOrderByWithRelationInput =
      sort === 'ratingAsc'
        ? { rating: 'asc' }
        : sort === 'ratingDesc'
          ? { rating: 'desc' }
          : sort === 'helpfulDesc'
            ? { helpfulVotes: { _count: 'desc' } }
            : { createdAt: 'desc' };

    const [items, total] = await Promise.all([
      this.prisma.review.findMany({
        where,
        orderBy:
          sort === 'helpfulDesc'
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

    const userIds = Array.from(new Set(items.map((i) => i.userId))).filter(
      Boolean,
    );
    const purchasedByUserId = new Set<string>();
    if (userIds.length > 0) {
      const purchasedRows = await this.prisma.orderItem.findMany({
        where: {
          gameId: game.id,
          order: { status: 'PAID', userId: { in: userIds } },
        },
        select: { order: { select: { userId: true } } },
      });
      for (const row of purchasedRows) {
        if (row.order?.userId) purchasedByUserId.add(row.order.userId);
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

  @Get('games/:slug/review-summary')
  async reviewSummary(@Param('slug') slug: string) {
    const s = slug.trim();
    const game = await this.prisma.game.findFirst({
      where: { slug: s, status: 'PUBLISHED' },
      select: { id: true },
    });
    if (!game) return { message: 'Not found' };

    const agg = await this.prisma.gameRatingAgg.findUnique({
      where: { gameId: game.id },
      select: { avgRating: true, totalReviews: true, histogram: true },
    });

    return {
      avgRating: agg?.avgRating ?? null,
      totalReviews: agg?.totalReviews ?? 0,
      histogram: (agg?.histogram as Record<
        1 | 2 | 3 | 4 | 5,
        number
      > | null) ?? {
        1: 0,
        2: 0,
        3: 0,
        4: 0,
        5: 0,
      },
    };
  }
}
