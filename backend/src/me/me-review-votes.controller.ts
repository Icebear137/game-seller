import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NextAuthJwtGuard } from '../auth/nextauth-jwt.guard';

type AuthedReq = {
  user?: { sub?: string };
};

@UseGuards(NextAuthJwtGuard)
@Controller('me/review-votes')
export class MeReviewVotesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('status')
  async status(@Req() req: AuthedReq, @Query('ids') idsRaw?: string) {
    const userId = req.user?.sub;
    if (!userId) return { votedIds: [] };

    const ids = (idsRaw ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 200);
    if (ids.length === 0) return { votedIds: [] };

    const rows = await this.prisma.reviewHelpfulVote.findMany({
      where: { userId, reviewId: { in: ids } },
      select: { reviewId: true },
    });
    return { votedIds: rows.map((r) => r.reviewId) };
  }

  @Post()
  async toggle(
    @Req() req: AuthedReq,
    @Body() body: { reviewId?: string } | undefined,
  ) {
    const userId = req.user?.sub;
    if (!userId) return { message: 'Unauthorized' };

    const reviewId = body?.reviewId?.trim();
    if (!reviewId) return { message: 'Thiếu reviewId.' };

    const review = await this.prisma.review.findUnique({
      where: { id: reviewId },
      select: { id: true },
    });
    if (!review) return { message: 'Review không tồn tại.' };

    const existed = await this.prisma.reviewHelpfulVote.findUnique({
      where: { reviewId_userId: { reviewId, userId } },
      select: { id: true },
    });

    if (existed) {
      await this.prisma.reviewHelpfulVote.delete({ where: { id: existed.id } });
    } else {
      await this.prisma.reviewHelpfulVote.create({
        data: { reviewId, userId },
      });
    }

    const helpfulCount = await this.prisma.reviewHelpfulVote.count({
      where: { reviewId },
    });
    return { voted: !existed, helpfulCount };
  }
}
