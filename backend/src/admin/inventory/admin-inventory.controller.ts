import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AdminTokenGuard } from '../utils/admin-token.guard';

@UseGuards(AdminTokenGuard)
@Controller('admin/inventory')
export class AdminInventoryController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('low')
  async low(@Query('threshold') thresholdRaw?: string, @Query('take') takeRaw?: string) {
    const threshold = Math.min(
      500,
      Math.max(0, Math.floor(Number(thresholdRaw ?? 5) || 5)),
    );
    const take = Math.min(200, Math.max(1, Math.floor(Number(takeRaw ?? 80) || 80)));

    // Source of truth: AVAILABLE keys. Include 0 available (LEFT JOIN).
    const rows = await this.prisma.$queryRaw<
      {
        id: string;
        slug: string;
        title: string;
        status: 'DRAFT' | 'PUBLISHED';
        stock: number;
        available: number;
        sold: number;
        totalKeys: number;
        updatedAt: Date;
      }[]
    >(Prisma.sql`
      SELECT
        g."id" as id,
        g."slug" as slug,
        g."title" as title,
        g."status" as status,
        g."stock" as stock,
        COALESCE(a."cnt", 0)::int as available,
        COALESCE(s."cnt", 0)::int as sold,
        (COALESCE(a."cnt", 0) + COALESCE(s."cnt", 0))::int as "totalKeys",
        g."updatedAt" as "updatedAt"
      FROM "Game" g
      LEFT JOIN (
        SELECT "gameId", COUNT(*)::int as cnt
        FROM "GameKey"
        WHERE "status" = 'AVAILABLE'
        GROUP BY 1
      ) a ON a."gameId" = g."id"
      LEFT JOIN (
        SELECT "gameId", COUNT(*)::int as cnt
        FROM "GameKey"
        WHERE "status" = 'SOLD'
        GROUP BY 1
      ) s ON s."gameId" = g."id"
      WHERE COALESCE(a."cnt", 0) <= ${threshold}
      ORDER BY COALESCE(a."cnt", 0) ASC, g."updatedAt" DESC
      LIMIT ${take}
    `);

    return {
      threshold,
      take,
      items: rows.map((r) => ({
        id: r.id,
        slug: r.slug,
        title: r.title,
        status: r.status,
        stock: r.stock,
        available: Number(r.available ?? 0),
        sold: Number(r.sold ?? 0),
        totalKeys: Number(r.totalKeys ?? 0),
        updatedAt: r.updatedAt.toISOString(),
      })),
    };
  }
}

