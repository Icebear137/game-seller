import type { StoredNotificationPrefs } from '../notifications/notifications.service';
import { NotificationsService } from '../notifications/notifications.service';
type AuthedReq = {
    user?: {
        sub?: string;
    };
};
export declare class MeNotificationPreferencesController {
    private readonly notifications;
    constructor(notifications: NotificationsService);
    get(req: AuthedReq): Promise<{
        types: Record<import("@prisma/client").$Enums.NotificationType, boolean>;
        email: {
            orders: boolean;
            wishlist: boolean;
            security: boolean;
        };
        emailConfigured: boolean;
    }>;
    patch(req: AuthedReq, body: {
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
}
export {};
