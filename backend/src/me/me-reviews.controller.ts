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
import { recomputeGameRatingAgg } from '../store/rating-agg';

type AuthedReq = {
  user?: { sub?: string };
};

@UseGuards(NextAuthJwtGuard)
@Controller('me/reviews')
export class MeReviewsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async myReviews(@Req() req: AuthedReq) {
    const userId = req.user?.sub;
    if (!userId) return { items: [] };

    const items = await this.prisma.review.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      take: 50,
      select: {
        id: true,
        rating: true,
        content: true,
        createdAt: true,
        updatedAt: true,
        game: { select: { id: true, title: true, slug: true, coverUrl: true } },
      },
    });

    return { items };
  }

  @Get('eligibility/:gameId')
  async eligibility(@Req() req: AuthedReq, @Param('gameId') gameId: string) {
    const userId = req.user?.sub;
    if (!userId) return { canReview: false, reason: 'UNAUTHORIZED' };

    const id = gameId.trim();
    if (!id) return { canReview: false, reason: 'INVALID_GAME' };

    const purchased = await this.prisma.orderItem.findFirst({
      where: { gameId: id, order: { userId, status: 'PAID' } },
      select: { id: true },
    });

    return {
      canReview: Boolean(purchased),
      reason: purchased ? null : 'NOT_PURCHASED',
    };
  }

  @Get('by-game/:gameId')
  async myReviewForGame(
    @Req() req: AuthedReq,
    @Param('gameId') gameId: string,
  ) {
    const userId = req.user?.sub;
    if (!userId) return { review: null };

    const id = gameId.trim();
    if (!id) return { review: null };

    const review = await this.prisma.review.findUnique({
      where: { userId_gameId: { userId, gameId: id } },
      select: {
        id: true,
        rating: true,
        content: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    return { review };
  }

  @Post()
  async createOrUpdate(
    @Req() req: AuthedReq,
    @Body()
    body:
      | {
          gameId?: string;
          rating?: number;
          content?: string | null;
        }
      | undefined,
  ) {
    const userId = req.user?.sub;
    if (!userId) return { message: 'Unauthorized' };

    const gameId = body?.gameId?.trim();
    const rating = Math.floor(Number(body?.rating));
    const content =
      body?.content === null ? null : body?.content?.trim() || null;

    if (!gameId) return { message: 'Thiếu gameId.' };
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      return { message: 'Rating không hợp lệ (1-5).' };
    }
    if (content && content.length > 2000) {
      return { message: 'Nội dung quá dài (tối đa 2000 ký tự).' };
    }

    const purchased = await this.prisma.orderItem.findFirst({
      where: { gameId, order: { userId, status: 'PAID' } },
      select: { id: true },
    });
    if (!purchased) return { message: 'Bạn cần mua game trước khi review.' };

    const review = await this.prisma.review.upsert({
      where: { userId_gameId: { userId, gameId } },
      create: { userId, gameId, rating, content, isHidden: false },
      update: { rating, content, isHidden: false },
      select: {
        id: true,
        rating: true,
        content: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    await recomputeGameRatingAgg(this.prisma, gameId);
    return { review };
  }

  @Delete(':id')
  async remove(@Req() req: AuthedReq, @Param('id') id: string) {
    const userId = req.user?.sub;
    if (!userId) return { message: 'Unauthorized' };

    const before = await this.prisma.review.findFirst({
      where: { id, userId },
      select: { gameId: true },
    });

    await this.prisma.review.deleteMany({ where: { id, userId } });
    if (before?.gameId) {
      await recomputeGameRatingAgg(this.prisma, before.gameId);
    }
    return { ok: true };
  }
}
