import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NextAuthJwtGuard } from '../auth/nextauth-jwt.guard';

type AuthedReq = {
  user?: { sub?: string };
};

@UseGuards(NextAuthJwtGuard)
@Controller('me/wishlist')
export class MeWishlistController {
  constructor(private readonly prisma: PrismaService) {}

  /** Danh sách gameId trong wishlist — dùng hydrate UI (icon tim) nhanh. */
  @Get('ids')
  async ids(@Req() req: AuthedReq) {
    const userId = req.user?.sub;
    if (!userId) return { ids: [] as string[] };

    const rows = await this.prisma.wishlist.findMany({
      where: { userId },
      select: { gameId: true },
      orderBy: { id: 'desc' },
    });

    return { ids: rows.map((r) => r.gameId) };
  }

  @Get()
  async list(@Req() req: AuthedReq) {
    const userId = req.user?.sub;
    if (!userId) return { items: [] };

    const items = await this.prisma.wishlist.findMany({
      where: { userId },
      orderBy: { id: 'desc' },
      select: {
        id: true,
        game: {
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
        },
      },
    });

    return {
      items: items.map((x) => ({ id: x.id, game: x.game })),
    };
  }

  @Post()
  async add(
    @Req() req: AuthedReq,
    @Body() body: { gameId?: string } | undefined,
  ) {
    const userId = req.user?.sub;
    const gameId = body?.gameId?.trim();
    if (!userId) return { message: 'Unauthorized' };
    if (!gameId) return { message: 'Thiếu gameId' };

    await this.prisma.wishlist.upsert({
      where: { userId_gameId: { userId, gameId } },
      create: { userId, gameId },
      update: {},
    });

    return { ok: true };
  }

  @Delete(':gameId')
  async remove(@Req() req: AuthedReq, @Param('gameId') gameId: string) {
    const userId = req.user?.sub;
    if (!userId) return { message: 'Unauthorized' };

    await this.prisma.wishlist.deleteMany({
      where: { userId, gameId },
    });

    return { ok: true };
  }
}
