import { NotificationsService } from '../../notifications/notifications.service';
export declare class AdminNotificationsController {
    private readonly notifications;
    constructor(notifications: NotificationsService);
    broadcast(body: {
        title?: string;
        body?: string;
    }): Promise<{
        message: string;
    } | {
        sent: number;
        ok: boolean;
        broadcastId: `${string}-${string}-${string}-${string}-${string}`;
        message?: undefined;
    }>;
}
