import { PrismaService } from '../prisma/prisma.service';
type AuthedReq = {
    user?: {
        sub?: string;
    };
};
export declare class MeOrdersController {
    private readonly prisma;
    constructor(prisma: PrismaService);
    list(req: AuthedReq): Promise<{
        items: {
            id: string;
            status: import("@prisma/client").$Enums.OrderStatus;
            createdAt: Date;
            _count: {
                items: number;
            };
            totalPrice: number;
            paymentMethod: import("@prisma/client").$Enums.PaymentProvider | null;
            paidAt: Date | null;
        }[];
    }>;
    detail(req: AuthedReq, id: string): Promise<{
        message: string;
        order?: undefined;
    } | {
        order: {
            transaction: {
                id: string;
                status: import("@prisma/client").$Enums.TransactionStatus;
                createdAt: Date;
                provider: import("@prisma/client").$Enums.PaymentProvider;
                transactionId: string;
                amount: number;
            } | null;
            id: string;
            status: import("@prisma/client").$Enums.OrderStatus;
            createdAt: Date;
            subtotal: number;
            discountAmount: number;
            couponCode: string | null;
            totalPrice: number;
            paymentMethod: import("@prisma/client").$Enums.PaymentProvider | null;
            itemsSnapshot: import("@prisma/client/runtime/library").JsonValue;
            paidAt: Date | null;
            items: {
                id: string;
                gameId: string;
                title: string;
                price: number;
                key: string;
            }[];
        };
        message?: undefined;
    }>;
}
export {};
