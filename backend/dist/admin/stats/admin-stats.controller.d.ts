import { PrismaService } from '../../prisma/prisma.service';
type RevenueGranularity = 'day' | 'week' | 'month' | 'year';
export declare class AdminStatsController {
    private readonly prisma;
    constructor(prisma: PrismaService);
    summary(): Promise<{
        counts: {
            games: number;
            keys: number;
            users: number;
            keysAvailable: number;
            keysSold: number;
            ordersPaid: number;
            ordersPending: number;
            ordersFailed: number;
        };
        revenue: {
            allTime: number;
            today: number;
            ordersToday: number;
            last7d: number;
            orders7d: number;
            last30d: number;
            orders30d: number;
        };
        ratios: {
            aovToday: number;
            aov7d: number;
            aov30d: number;
            failRateAll: number;
        };
        meta: {
            now: string;
            timezone: string;
            windows: {
                todayStart: string;
                last7Start: string;
                last30Start: string;
            };
        };
    }>;
    revenueSeries(granularityRaw?: string, fromRaw?: string, toRaw?: string, takeRaw?: string): Promise<{
        granularity: RevenueGranularity;
        from: string;
        to: string;
        items: {
            period: string;
            revenue: number;
            orders: number;
        }[];
    }>;
}
export {};
