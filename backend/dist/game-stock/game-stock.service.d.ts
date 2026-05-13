import type { Prisma } from '@prisma/client';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
export declare class GameStockService {
    private readonly prisma;
    private readonly notifications;
    constructor(prisma: PrismaService, notifications: NotificationsService);
    private db;
    finalizeStockAfterKeyChange(gameId: string, previousAvailableCount: number, tx?: Prisma.TransactionClient): Promise<void>;
}
