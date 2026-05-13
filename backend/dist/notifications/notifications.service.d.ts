import { EmailService } from '../email/email.service';
import { PrismaService } from '../prisma/prisma.service';
export type StoredNotificationPrefs = {
    types?: Partial<Record<string, boolean>>;
    email?: {
        orders?: boolean;
        wishlist?: boolean;
        security?: boolean;
    };
};
export declare class NotificationsService {
    private readonly prisma;
    private readonly email;
    constructor(prisma: PrismaService, email: EmailService);
    private defaultTypesEnabled;
    private mergeTypesFromRaw;
    private emailPrefsFromRaw;
    private loadTypeMaps;
    private createManyFiltered;
    notifyWishlistPriceDrop(gameId: string, gameTitle: string, slug: string, oldPrice: number, oldDiscount: number | null, newPrice: number, newDiscount: number | null): Promise<void>;
    notifyUserBanned(userId: string): Promise<void>;
    notifyOrderPaid(userId: string, orderId: string): Promise<void>;
    notifyOrderFailed(userId: string, orderId: string): Promise<void>;
    notifyReviewHidden(userId: string, gameTitle: string, slug: string): Promise<void>;
    notifyReviewVisible(userId: string, gameTitle: string, slug: string): Promise<void>;
    notifyWishlistOutOfStock(gameId: string, gameTitle: string, slug: string): Promise<void>;
    notifyWishlistBackInStock(gameId: string, gameTitle: string, slug: string): Promise<void>;
    notifyCouponExpiringSoon(code: string, expireAt: Date): Promise<void>;
    broadcastSystem(params: {
        title: string;
        body: string;
        broadcastId: string;
    }): Promise<{
        sent: number;
    }>;
    getPrefsForUser(userId: string): Promise<{
        types: Record<import("@prisma/client").$Enums.NotificationType, boolean>;
        email: {
            orders: boolean;
            wishlist: boolean;
            security: boolean;
        };
        emailConfigured: boolean;
    }>;
    updatePrefsForUser(userId: string, body: {
        types?: Record<string, boolean>;
        email?: StoredNotificationPrefs['email'];
    }): Promise<{
        types: Record<import("@prisma/client").$Enums.NotificationType, boolean>;
        email: {
            orders: boolean;
            wishlist: boolean;
            security: boolean;
        };
        emailConfigured: boolean;
    }>;
    listForUser(params: {
        userId: string;
        take?: number;
        cursor?: string | null;
    }): Promise<{
        notifications: {
            id: string;
            createdAt: Date;
            gameId: string | null;
            type: import("@prisma/client").$Enums.NotificationType;
            title: string;
            body: string | null;
            readAt: Date | null;
            metadata: import("@prisma/client/runtime/library").JsonValue;
        }[];
        unreadCount: number;
        nextCursor: string | null;
    }>;
    markRead(userId: string, notificationId: string): Promise<boolean>;
    markAllRead(userId: string): Promise<void>;
}
