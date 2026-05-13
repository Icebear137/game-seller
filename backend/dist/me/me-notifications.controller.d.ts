import { NotificationsService } from '../notifications/notifications.service';
type AuthedReq = {
    user?: {
        sub?: string;
    };
};
export declare class MeNotificationsController {
    private readonly notifications;
    constructor(notifications: NotificationsService);
    list(req: AuthedReq, takeRaw?: string, cursor?: string): Promise<{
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
    markAll(req: AuthedReq): Promise<{
        ok: boolean;
    }>;
    markOne(req: AuthedReq, id: string): Promise<{
        message: string;
        ok?: undefined;
    } | {
        ok: boolean;
        message?: undefined;
    }>;
}
export {};
