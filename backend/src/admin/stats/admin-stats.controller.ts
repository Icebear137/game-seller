import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AdminTokenGuard } from '../utils/admin-token.guard';

type RevenueGranularity = 'day' | 'week' | 'month' | 'year';

function parseGranularity(v: unknown): RevenueGranularity {
  if (v === 'week' || v === 'month' || v === 'year' || v === 'day') return v;
  return 'day';
}

function toUtcDateOrNull(v: unknown): Date | null {
  if (typeof v !== 'string') return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

function startOfUtcDay(d: Date) {
  const x = new Date(d);
  x.setUTCHours(0, 0, 0, 0);
  return x;
}

function daysAgoUtcStart(now: Date, daysAgo: number) {
  const d = startOfUtcDay(now);
  d.setUTCDate(d.getUTCDate() - Math.max(0, Math.floor(daysAgo)));
  return d;
}

@UseGuards(AdminTokenGuard)
@Controller('admin/stats')
export class AdminStatsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('summary')
  async summary() {
    const now = new Date();
    const todayStart = startOfUtcDay(now);
    const last7Start = daysAgoUtcStart(now, 7);
    const last30Start = daysAgoUtcStart(now, 30);

    const [
      totalGames,
      totalKeys,
      totalUsers,
      keysAvailable,
      keysSold,
      paidOrdersTotal,
      pendingOrders,
      failedOrders,
      revenueAllTimeAgg,
      revenueTodayAgg,
      revenue7dAgg,
      revenue30dAgg,
    ] = await Promise.all([
      this.prisma.game.count(),
      this.prisma.gameKey.count(),
      this.prisma.user.count(),
      this.prisma.gameKey.count({ where: { status: 'AVAILABLE' } }),
      this.prisma.gameKey.count({ where: { status: 'SOLD' } }),
      this.prisma.order.count({ where: { status: 'PAID' } }),
      this.prisma.order.count({ where: { status: 'PENDING' } }),
      this.prisma.order.count({ where: { status: 'FAILED' } }),
      this.prisma.order.aggregate({
        where: { status: 'PAID', paidAt: { not: null } },
        _sum: { totalPrice: true },
      }),
      this.prisma.order.aggregate({
        where: { status: 'PAID', paidAt: { not: null, gte: todayStart } },
        _sum: { totalPrice: true },
        _count: { _all: true },
      }),
      this.prisma.order.aggregate({
        where: { status: 'PAID', paidAt: { not: null, gte: last7Start } },
        _sum: { totalPrice: true },
        _count: { _all: true },
      }),
      this.prisma.order.aggregate({
        where: { status: 'PAID', paidAt: { not: null, gte: last30Start } },
        _sum: { totalPrice: true },
        _count: { _all: true },
      }),
    ]);

    const ordersToday = revenueTodayAgg._count._all ?? 0;
    const revenueToday = revenueTodayAgg._sum.totalPrice ?? 0;
    const orders7d = revenue7dAgg._count._all ?? 0;
    const revenue7d = revenue7dAgg._sum.totalPrice ?? 0;
    const orders30d = revenue30dAgg._count._all ?? 0;
    const revenue30d = revenue30dAgg._sum.totalPrice ?? 0;

    const totalOrdersAll =
      Number(paidOrdersTotal ?? 0) +
      Number(pendingOrders ?? 0) +
      Number(failedOrders ?? 0);
    const failRateAll = totalOrdersAll > 0 ? failedOrders / totalOrdersAll : 0;

    return {
      counts: {
        games: totalGames,
        keys: totalKeys,
        users: totalUsers,
        keysAvailable,
        keysSold,
        ordersPaid: paidOrdersTotal,
        ordersPending: pendingOrders,
        ordersFailed: failedOrders,
      },
      revenue: {
        allTime: revenueAllTimeAgg._sum.totalPrice ?? 0,
        today: revenueToday,
        ordersToday,
        last7d: revenue7d,
        orders7d,
        last30d: revenue30d,
        orders30d,
      },
      ratios: {
        aovToday: ordersToday > 0 ? revenueToday / ordersToday : 0,
        aov7d: orders7d > 0 ? revenue7d / orders7d : 0,
        aov30d: orders30d > 0 ? revenue30d / orders30d : 0,
        failRateAll,
      },
      meta: {
        now: now.toISOString(),
        timezone: 'UTC',
        windows: {
          todayStart: todayStart.toISOString(),
          last7Start: last7Start.toISOString(),
          last30Start: last30Start.toISOString(),
        },
      },
    };
  }

  @Get('revenue')
  async revenueSeries(
    @Query('granularity') granularityRaw?: string,
    @Query('from') fromRaw?: string,
    @Query('to') toRaw?: string,
    @Query('take') takeRaw?: string,
  ) {
    const granularity = parseGranularity(granularityRaw);
    const take = Math.min(Math.max(Number(takeRaw ?? 30) || 30, 1), 400);

    const now = new Date();
    const to = toUtcDateOrNull(toRaw) ?? now;
    const from =
      toUtcDateOrNull(fromRaw) ??
      new Date(to.getTime() - 1000 * 60 * 60 * 24 * 35);

    // Postgres date_trunc grouping cho chart nhanh, đơn giản.
    const trunc =
      granularity === 'month'
        ? Prisma.raw(`'month'`)
        : granularity === 'week'
          ? Prisma.raw(`'week'`)
        : granularity === 'year'
          ? Prisma.raw(`'year'`)
          : Prisma.raw(`'day'`);

    const rows = await this.prisma.$queryRaw<
      { period: Date; revenue: number; orders: number }[]
    >(Prisma.sql`
      SELECT
        date_trunc(${trunc}, "paidAt") AS period,
        COALESCE(SUM("totalPrice"), 0)::float AS revenue,
        COUNT(*)::int AS orders
      FROM "Order"
      WHERE "status" = 'PAID'
        AND "paidAt" IS NOT NULL
        AND "paidAt" >= ${from}
        AND "paidAt" <= ${to}
      GROUP BY 1
      ORDER BY 1 DESC
      LIMIT ${take}
    `);

    // trả về theo thứ tự tăng dần để vẽ chart.
    const items = [...rows]
      .sort((a, b) => a.period.getTime() - b.period.getTime())
      .map((r) => ({
        period: r.period.toISOString(),
        revenue: Number(r.revenue ?? 0),
        orders: Number(r.orders ?? 0),
      }));

    return {
      granularity,
      from: from.toISOString(),
      to: to.toISOString(),
      items,
    };
  }
}
