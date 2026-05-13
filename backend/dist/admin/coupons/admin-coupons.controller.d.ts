import { NotificationsService } from '../../notifications/notifications.service';
import { PrismaService } from '../../prisma/prisma.service';
type DiscountType = 'PERCENT' | 'FIXED';
export declare class AdminCouponsController {
    private readonly prisma;
    private readonly notifications;
    constructor(prisma: PrismaService, notifications: NotificationsService);
    list(q?: string, take?: string, skip?: string): Promise<{
        items: {
            id: string;
            createdAt: Date;
            code: string;
            discountType: import("@prisma/client").$Enums.DiscountType;
            discountValue: number;
            maxUsage: number;
            usedCount: number;
            expireAt: Date;
        }[];
        page: {
            take: number;
            skip: number;
            total: number;
        };
    }>;
    create(body: {
        code?: string;
        discountType?: DiscountType;
        discountValue?: number;
        maxUsage?: number;
        expireAt?: string;
    } | undefined): Promise<{
        message: string;
        coupon?: undefined;
    } | {
        coupon: {
            id: string;
            createdAt: Date;
            code: string;
            discountType: import("@prisma/client").$Enums.DiscountType;
            discountValue: number;
            maxUsage: number;
            usedCount: number;
            expireAt: Date;
        };
        message?: undefined;
    }>;
    update(id: string, body: {
        discountType?: DiscountType;
        discountValue?: number;
        maxUsage?: number;
        expireAt?: string;
    } | undefined): Promise<{
        message: string;
        coupon?: undefined;
    } | {
        coupon: {
            id: string;
            createdAt: Date;
            code: string;
            discountType: import("@prisma/client").$Enums.DiscountType;
            discountValue: number;
            maxUsage: number;
            usedCount: number;
            expireAt: Date;
        };
        message?: undefined;
    }>;
    remove(id: string): Promise<{
        ok: boolean;
    }>;
}
export {};
