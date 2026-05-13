"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AdminStatsController = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../../prisma/prisma.service");
const admin_token_guard_1 = require("../utils/admin-token.guard");
function parseGranularity(v) {
    if (v === 'week' || v === 'month' || v === 'year' || v === 'day')
        return v;
    return 'day';
}
function toUtcDateOrNull(v) {
    if (typeof v !== 'string')
        return null;
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? null : d;
}
function startOfUtcDay(d) {
    const x = new Date(d);
    x.setUTCHours(0, 0, 0, 0);
    return x;
}
function daysAgoUtcStart(now, daysAgo) {
    const d = startOfUtcDay(now);
    d.setUTCDate(d.getUTCDate() - Math.max(0, Math.floor(daysAgo)));
    return d;
}
let AdminStatsController = class AdminStatsController {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async summary() {
        const now = new Date();
        const todayStart = startOfUtcDay(now);
        const last7Start = daysAgoUtcStart(now, 7);
        const last30Start = daysAgoUtcStart(now, 30);
        const [totalGames, totalKeys, totalUsers, keysAvailable, keysSold, paidOrdersTotal, pendingOrders, failedOrders, revenueAllTimeAgg, revenueTodayAgg, revenue7dAgg, revenue30dAgg,] = await Promise.all([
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
        const totalOrdersAll = Number(paidOrdersTotal ?? 0) +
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
    async revenueSeries(granularityRaw, fromRaw, toRaw, takeRaw) {
        const granularity = parseGranularity(granularityRaw);
        const take = Math.min(Math.max(Number(takeRaw ?? 30) || 30, 1), 400);
        const now = new Date();
        const to = toUtcDateOrNull(toRaw) ?? now;
        const from = toUtcDateOrNull(fromRaw) ??
            new Date(to.getTime() - 1000 * 60 * 60 * 24 * 35);
        const trunc = granularity === 'month'
            ? client_1.Prisma.raw(`'month'`)
            : granularity === 'week'
                ? client_1.Prisma.raw(`'week'`)
                : granularity === 'year'
                    ? client_1.Prisma.raw(`'year'`)
                    : client_1.Prisma.raw(`'day'`);
        const rows = await this.prisma.$queryRaw(client_1.Prisma.sql `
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
};
exports.AdminStatsController = AdminStatsController;
__decorate([
    (0, common_1.Get)('summary'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], AdminStatsController.prototype, "summary", null);
__decorate([
    (0, common_1.Get)('revenue'),
    __param(0, (0, common_1.Query)('granularity')),
    __param(1, (0, common_1.Query)('from')),
    __param(2, (0, common_1.Query)('to')),
    __param(3, (0, common_1.Query)('take')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, String]),
    __metadata("design:returntype", Promise)
], AdminStatsController.prototype, "revenueSeries", null);
exports.AdminStatsController = AdminStatsController = __decorate([
    (0, common_1.UseGuards)(admin_token_guard_1.AdminTokenGuard),
    (0, common_1.Controller)('admin/stats'),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], AdminStatsController);
//# sourceMappingURL=admin-stats.controller.js.map