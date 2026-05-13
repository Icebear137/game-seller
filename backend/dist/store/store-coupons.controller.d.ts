import { PrismaService } from '../prisma/prisma.service';
export declare class StoreCouponsController {
    private readonly prisma;
    constructor(prisma: PrismaService);
    preview(body: {
        code?: string;
        subtotal?: number;
    } | undefined): Promise<{
        message: string;
        ok?: undefined;
        coupon?: undefined;
        subtotal?: undefined;
        discountAmount?: undefined;
        total?: undefined;
    } | {
        ok: boolean;
        coupon: {
            code: string;
            discountType: import("@prisma/client").$Enums.DiscountType;
            discountValue: number;
        };
        subtotal: number;
        discountAmount: number;
        total: number;
        message?: undefined;
    }>;
}
