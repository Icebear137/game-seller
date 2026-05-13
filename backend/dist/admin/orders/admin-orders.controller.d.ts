import { PrismaService } from '../../prisma/prisma.service';
type OrderStatus = 'PENDING' | 'PAID' | 'FAILED';
export declare class AdminOrdersController {
    private readonly prisma;
    constructor(prisma: PrismaService);
    list(status?: OrderStatus, q?: string, takeRaw?: string, skipRaw?: string): Promise<{
        items: {
            user: {
                name: string | null;
                id: string;
                email: string;
            };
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
        page: {
            take: number;
            skip: number;
            total: number;
        };
    }>;
    detail(id: string): Promise<{
        message: string;
        order?: undefined;
    } | {
        order: {
            user: {
                name: string | null;
                id: string;
                email: string;
                image: string | null;
            };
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
            totalPrice: number;
            paymentMethod: import("@prisma/client").$Enums.PaymentProvider | null;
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
