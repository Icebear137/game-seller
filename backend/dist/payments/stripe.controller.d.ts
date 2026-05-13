import type { Request } from 'express';
import { ConfigService } from '@nestjs/config';
import { GameStockService } from '../game-stock/game-stock.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
type RawBodyRequest = Request & {
    body: Buffer;
};
type AuthenticatedRequest = Request & {
    user?: {
        sub?: string;
    };
};
export declare class StripeController {
    private readonly config;
    private readonly prisma;
    private readonly notifications;
    private readonly gameStock;
    private readonly stripe?;
    constructor(config: ConfigService, prisma: PrismaService, notifications: NotificationsService, gameStock: GameStockService);
    createCheckoutSession(req: AuthenticatedRequest, body: {
        items?: {
            gameId: string;
            qty: number;
        }[];
        couponCode?: string;
        successUrl?: string;
        cancelUrl?: string;
    }): Promise<{
        message: string;
        checkoutUrl?: undefined;
        orderId?: undefined;
        sessionId?: undefined;
    } | {
        checkoutUrl: any;
        orderId: string;
        sessionId: any;
        message?: undefined;
    }>;
    webhook(req: RawBodyRequest, signature?: string): Promise<{
        ok: boolean;
        received?: undefined;
    } | {
        received: boolean;
        ok?: undefined;
    }>;
}
export {};
