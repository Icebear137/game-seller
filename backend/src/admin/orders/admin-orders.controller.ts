import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AdminTokenGuard } from '../utils/admin-token.guard';
import type { Prisma } from '@prisma/client';

type OrderStatus = 'PENDING' | 'PAID' | 'FAILED';

@UseGuards(AdminTokenGuard)
@Controller('admin/orders')
export class AdminOrdersController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list(
    @Query('status') status?: OrderStatus,
    @Query('q') q?: string,
    @Query('take') takeRaw?: string,
    @Query('skip') skipRaw?: string,
  ) {
    const take = Math.min(Math.max(Number(takeRaw ?? 20) || 20, 1), 100);
    const skip = Math.max(Number(skipRaw ?? 0) || 0, 0);
    const query = q?.trim();

    const where: Prisma.OrderWhereInput = {};
    if (status && ['PENDING', 'PAID', 'FAILED'].includes(status)) {
      where.status = status;
    }

    if (query) {
      where.OR = [
        { id: { contains: query, mode: 'insensitive' } },
        { user: { email: { contains: query, mode: 'insensitive' } } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take,
        skip,
        select: {
          id: true,
          status: true,
          paymentMethod: true,
          totalPrice: true,
          createdAt: true,
          paidAt: true,
          user: { select: { id: true, email: true, name: true } },
          _count: { select: { items: true } },
        },
      }),
      this.prisma.order.count({ where }),
    ]);

    return {
      items,
      page: { take, skip, total },
    };
  }

  @Get(':id')
  async detail(@Param('id') id: string) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      select: {
        id: true,
        status: true,
        paymentMethod: true,
        totalPrice: true,
        createdAt: true,
        paidAt: true,
        user: { select: { id: true, email: true, name: true, image: true } },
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
