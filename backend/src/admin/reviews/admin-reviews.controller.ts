import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { NotificationsService } from '../../notifications/notifications.service';
import { PrismaService } from '../../prisma/prisma.service';
import { AdminTokenGuard } from '../utils/admin-token.guard';
import { recomputeGameRatingAgg } from '../../store/rating-agg';

@UseGuards(AdminTokenGuard)
@Controller('admin/reviews')
export class AdminReviewsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  @Get()
  async list(
    @Query('q') q?: string,
    @Query('gameId') gameId?: string,
    @Query('hidden') hidden?: string,
    @Query('take') take?: string,
    @Query('skip') skip?: string,
  ) {
    const takeN = Math.min(100, Math.max(1, Math.floor(Number(take ?? 20))));
    const skipN = Math.max(0, Math.floor(Number(skip ?? 0)));
    const query = q?.trim();
    const gid = gameId?.trim();

    const where: Prisma.ReviewWhereInput = {};
    if (gid) where.gameId = gid;
    if (hidden === 'yes') where.isHidden = true;
    else if (hidden === 'no') where.isHidden = false;

    if (query) {
      where.OR = [
        { content: { contains: query, mode: 'insensitive' } },
        { user: { email: { contains: query, mode: 'insensitive' } } },
        { game: { title: { contains: query, mode: 'insensitive' } } },
      ];
    }

    const [total, items] = await Promise.all([
      this.prisma.review.count({ where }),
      this.prisma.review.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: takeN,
        skip: skipN,
        select: {
          id: true,
          rating: true,
          content: true,
          isHidden: true,
          _count: { select: { helpfulVotes: true } },
          createdAt: true,
          updatedAt: true,
          user: { select: { id: true, email: true, name: true } },
          game: { select: { id: true, title: true, slug: true } },
        },
      }),
    ]);

    return {
      items: items.map((i) => ({
        ...i,
        helpfulCount: i._count.helpfulVotes,
      })),
      page: { take: takeN, skip: skipN, total },
    };
  }

  @Post(':id/reset-helpful')
  async resetHelpful(@Param('id') id: string) {
    const review = await this.prisma.review.findUnique({
      where: { id },
      select: { id: true, gameId: true },
    });
    if (!review) return { message: 'Review không tồn tại.' };

    await this.prisma.reviewHelpfulVote.deleteMany({ where: { reviewId: id } });
    return { ok: true };
  }

  @Patch(':id')
  async patchHidden(
    @Param('id') id: string,
    @Body() body: { isHidden?: boolean } | undefined,
  ) {
    if (typeof body?.isHidden !== 'boolean') {
      return { message: 'Thiếu isHidden (boolean).' };
    }
    try {
      const before = await this.prisma.review.findUnique({
        where: { id },
        select: {
          isHidden: true,
          userId: true,
          game: { select: { title: true, slug: true } },
        },
      });
      if (!before) return { message: 'Review không tồn tại.' };

      const review = await this.prisma.review.update({
        where: { id },
        data: { isHidden: body.isHidden },
        select: {
          id: true,
          isHidden: true,
          gameId: true,
        },
      });
      await recomputeGameRatingAgg(this.prisma, review.gameId);

      if (body.isHidden && !before.isHidden) {
        await this.notifications.notifyReviewHidden(
          before.userId,
          before.game.title,
          before.game.slug,
        );
      }
      if (!body.isHidden && before.isHidden) {
        await this.notifications.notifyReviewVisible(
          before.userId,
          before.game.title,
          before.game.slug,
        );
      }

      return { review };
    } catch {
      return { message: 'Không cập nhật được review.' };
    }
  }
}
