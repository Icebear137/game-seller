import { NotificationsService } from '../../notifications/notifications.service';
import { PrismaService } from '../../prisma/prisma.service';
type GameStatus = 'DRAFT' | 'PUBLISHED';
type GameSort = 'createdAtDesc' | 'createdAtAsc' | 'titleAsc' | 'titleDesc';
export declare class AdminGamesController {
    private readonly prisma;
    private readonly notifications;
    constructor(prisma: PrismaService, notifications: NotificationsService);
    list(q?: string, status?: GameStatus, sort?: GameSort, take?: string, skip?: string): Promise<{
        items: {
            id: string;
            status: import("@prisma/client").$Enums.GameStatus;
            createdAt: Date;
            updatedAt: Date;
            title: string;
            slug: string;
            price: number;
            discountPrice: number | null;
            coverUrl: string | null;
            stock: number;
            releaseAt: Date | null;
        }[];
        page: {
            take: number;
            skip: number;
            total: number;
        };
    }>;
    create(body: {
        title?: string;
        slug?: string;
        description?: string;
        coverUrl?: string | null;
        price?: number;
        discountPrice?: number | null;
        status?: GameStatus;
        releaseAt?: string | null;
    }): Promise<{
        message: string;
        game?: undefined;
    } | {
        game: {
            id: string;
            status: import("@prisma/client").$Enums.GameStatus;
            createdAt: Date;
            updatedAt: Date;
            title: string;
            slug: string;
            price: number;
            discountPrice: number | null;
            coverUrl: string | null;
            stock: number;
            releaseAt: Date | null;
        };
        message?: undefined;
    }>;
    update(id: string, body: {
        title?: string;
        slug?: string;
        description?: string | null;
        coverUrl?: string | null;
        price?: number;
        discountPrice?: number | null;
        status?: GameStatus;
        releaseAt?: string | null;
    }): Promise<{
        message: string;
        game?: undefined;
    } | {
        game: {
            id: string;
            status: import("@prisma/client").$Enums.GameStatus;
            createdAt: Date;
            updatedAt: Date;
            title: string;
            slug: string;
            price: number;
            discountPrice: number | null;
            coverUrl: string | null;
            stock: number;
            releaseAt: Date | null;
        };
        message?: undefined;
    }>;
    setCategories(id: string, body: {
        categoryIds?: string[];
    } | undefined): Promise<{
        ok: boolean;
    }>;
    remove(id: string): Promise<{
        ok: boolean;
    }>;
}
export {};
