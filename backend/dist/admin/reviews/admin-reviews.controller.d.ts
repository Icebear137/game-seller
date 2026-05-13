import { NotificationsService } from '../../notifications/notifications.service';
import { PrismaService } from '../../prisma/prisma.service';
export declare class AdminReviewsController {
    private readonly prisma;
    private readonly notifications;
    constructor(prisma: PrismaService, notifications: NotificationsService);
    list(q?: string, gameId?: string, hidden?: string, take?: string, skip?: string): Promise<{
        items: {
            helpfulCount: number;
            user: {
                name: string | null;
                id: string;
                email: string;
            };
            game: {
                id: string;
                title: string;
                slug: string;
            };
            id: string;
            createdAt: Date;
            updatedAt: Date;
            _count: {
                helpfulVotes: number;
            };
            rating: number;
            content: string | null;
            isHidden: boolean;
        }[];
        page: {
            take: number;
            skip: number;
            total: number;
        };
    }>;
    resetHelpful(id: string): Promise<{
        message: string;
        ok?: undefined;
    } | {
        ok: boolean;
        message?: undefined;
    }>;
    patchHidden(id: string, body: {
        isHidden?: boolean;
    } | undefined): Promise<{
        message: string;
        review?: undefined;
    } | {
        review: {
            id: string;
            gameId: string;
            isHidden: boolean;
        };
        message?: undefined;
    }>;
}
