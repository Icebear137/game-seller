import { Controller, Get, Param, Req, UseGuards } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NextAuthJwtGuard } from '../auth/nextauth-jwt.guard';

type AuthedReq = {
  user?: { sub?: string };
};

@UseGuards(NextAuthJwtGuard)
@Controller('me/orders')
export class MeOrdersController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list(@Req() req: AuthedReq) {
    const userId = req.user?.sub;
    if (!userId) return { items: [] };

    const items = await this.prisma.order.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: {
        id: true,
        status: true,
        paymentMethod: true,
        totalPrice: true,
        createdAt: true,
        paidAt: true,
        _count: { select: { items: true } },
      },
    });
    return { items };
  }

  @Get(':id')
  async detail(@Req() req: AuthedReq, @Param('id') id: string) {
    const userId = req.user?.sub;
    if (!userId) return { message: 'Unauthorized' };

    const order = await this.prisma.order.findFirst({
      where: { id, userId },
      select: {
        id: true,
        status: true,
        paymentMethod: true,
        subtotal: true,
        discountAmount: true,
        couponCode: true,
        totalPrice: true,
        createdAt: true,
        paidAt: true,
        itemsSnapshot: true,
        items: {
          select: {
            id: true,
            title: true,
            price: true,
            key: true,
            gameId: true,
          },
        },
        transaction: {
          select: {
            id: true,
            provider: true,
            transactionId: true,
            amount: true,
            status: true,
            createdAt: true,
          },
        },
      },
    });
    if (!order) return { message: 'Not found' };
    return { order };
  }
}
