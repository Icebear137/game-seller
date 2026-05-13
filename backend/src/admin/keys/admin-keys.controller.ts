import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { GameStockService } from '../../game-stock/game-stock.service';
import { PrismaService } from '../../prisma/prisma.service';
import { AdminTokenGuard } from '../utils/admin-token.guard';

function parseKeys(text: string) {
  const raw = text
    .split(/\r?\n/g)
    .map((s) => s.trim())
    .filter(Boolean);
  const seen = new Set<string>();
  const keys: string[] = [];
  const duplicatesInInput: string[] = [];
  for (const k of raw) {
    if (seen.has(k)) duplicatesInInput.push(k);
    else {
      seen.add(k);
      keys.push(k);
    }
  }
  return { keys, duplicatesInInput };
}

@UseGuards(AdminTokenGuard)
@Controller('admin/keys')
export class AdminKeysController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gameStock: GameStockService,
  ) {}

  @Get('summary')
  async summary() {
    const [games, grouped] = await Promise.all([
      this.prisma.game.findMany({
        select: { id: true, title: true, slug: true, status: true },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.gameKey.groupBy({
        by: ['gameId', 'status'],
        _count: { _all: true },
      }),
    ]);

    const counts = new Map<
      string,
      { available: number; sold: number; total: number }
    >();
    for (const g of games)
      counts.set(g.id, { available: 0, sold: 0, total: 0 });
    for (const row of grouped) {
      const c = counts.get(row.gameId) ?? { available: 0, sold: 0, total: 0 };
      const n = row._count._all;
      if (row.status === 'AVAILABLE') c.available += n;
      if (row.status === 'SOLD') c.sold += n;
      c.total += n;
      counts.set(row.gameId, c);
    }

    return {
      games: games.map((g) => ({
        ...g,
        counts: counts.get(g.id) ?? { available: 0, sold: 0, total: 0 },
      })),
    };
  }

  @Get()
  async list(
    @Query('gameId') gameId?: string,
    @Query('q') q?: string,
    @Query('status') status?: 'AVAILABLE' | 'SOLD',
    @Query('sort') sort?: 'createdAtDesc' | 'createdAtAsc',
    @Query('take') take?: string,
    @Query('skip') skip?: string,
  ) {
    const id = gameId?.trim();
    if (!id) return { message: 'Thiếu gameId.' };

    const takeN = Math.min(200, Math.max(1, Math.floor(Number(take ?? 20))));
    const skipN = Math.max(0, Math.floor(Number(skip ?? 0)));

    const query = q?.trim();
    const where: {
      gameId: string;
      status?: 'AVAILABLE' | 'SOLD';
      OR?: {
        key?: { contains: string; mode: 'insensitive' };
        orderId?: { contains: string; mode: 'insensitive' };
      }[];
    } = { gameId: id };
    if (status && (status === 'AVAILABLE' || status === 'SOLD'))
      where.status = status;
    if (query) {
      where.OR = [
        { key: { contains: query, mode: 'insensitive' } },
        { orderId: { contains: query, mode: 'insensitive' } },
      ];
    }

    const orderBy =
      sort === 'createdAtAsc'
        ? { createdAt: 'asc' as const }
        : { createdAt: 'desc' as const };

    const [total, items] = await Promise.all([
      this.prisma.gameKey.count({ where }),
      this.prisma.gameKey.findMany({
        where,
        orderBy,
        take: takeN,
        skip: skipN,
        select: {
          id: true,
          key: true,
          status: true,
          orderId: true,
          createdAt: true,
        },
      }),
    ]);

    return { items, page: { take: takeN, skip: skipN, total } };
  }

  @Post('import')
  async import(
    @Body()
    body: {
      gameId?: string;
      keysText?: string;
    },
  ) {
    const gameId = body?.gameId?.trim();
    const keysText = body?.keysText ?? '';
    if (!gameId) return { message: 'Thiếu gameId.' };

    const game = await this.prisma.game.findUnique({
      where: { id: gameId },
      select: { id: true, title: true },
    });
    if (!game) return { message: 'Game không tồn tại.' };

    const { keys, duplicatesInInput } = parseKeys(keysText);
    if (keys.length === 0) return { message: 'Chưa có key nào.' };

    const existed = await this.prisma.gameKey.findMany({
      where: { key: { in: keys } },
      select: { key: true },
    });
    const existedSet = new Set(existed.map((e) => e.key));
    const toInsert = keys.filter((k) => !existedSet.has(k));

    const previousAvailable = await this.prisma.gameKey.count({
      where: { gameId, status: 'AVAILABLE' },
    });

    const created = await this.prisma.gameKey.createMany({
      data: toInsert.map((k) => ({ gameId, key: k, status: 'AVAILABLE' })),
      skipDuplicates: true,
    });

    await this.gameStock.finalizeStockAfterKeyChange(
      gameId,
      previousAvailable,
    );

    return {
      game: { id: game.id, title: game.title },
      stats: {
        parsed: keys.length,
        inserted: created.count,
        existedInDb: existed.length,
        duplicatesInInput: duplicatesInInput.length,
      },
      sample: {
        duplicatesInInput: duplicatesInInput.slice(0, 10),
        existedInDb: existed.slice(0, 10).map((e) => e.key),
      },
    };
  }
}
