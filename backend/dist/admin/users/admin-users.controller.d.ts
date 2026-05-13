import { NotificationsService } from '../../notifications/notifications.service';
import { PrismaService } from '../../prisma/prisma.service';
type UserRole = 'USER' | 'ADMIN';
type UserStatus = 'ACTIVE' | 'BANNED';
export declare class AdminUsersController {
    private readonly prisma;
    private readonly notifications;
    constructor(prisma: PrismaService, notifications: NotificationsService);
    list(q?: string, role?: UserRole, status?: UserStatus, takeRaw?: string, skipRaw?: string): Promise<{
        items: {
            name: string | null;
            id: string;
            email: string;
            image: string | null;
            role: import("@prisma/client").$Enums.UserRole;
            status: import("@prisma/client").$Enums.UserStatus;
            createdAt: Date;
            updatedAt: Date;
            _count: {
                orders: number;
            };
        }[];
        page: {
            take: number;
            skip: number;
            total: number;
        };
    }>;
    update(id: string, body: {
        role?: UserRole;
        status?: UserStatus;
    } | undefined): Promise<{
        message: string;
        user?: undefined;
    } | {
        user: {
            name: string | null;
            id: string;
            email: string;
            image: string | null;
            role: import("@prisma/client").$Enums.UserRole;
            status: import("@prisma/client").$Enums.UserStatus;
            createdAt: Date;
            updatedAt: Date;
        };
        message?: undefined;
    }>;
}
export {};
