import { GameStockService } from '../../game-stock/game-stock.service';
import { PrismaService } from '../../prisma/prisma.service';
export declare class AdminKeysController {
    private readonly prisma;
    private readonly gameStock;
    constructor(prisma: PrismaService, gameStock: GameStockService);
    summary(): Promise<{
        games: {
            counts: {
                available: number;
                sold: number;
                total: number;
            };
            id: string;
            status: import("@prisma/client").$Enums.GameStatus;
            title: string;
            slug: string;
        }[];
    }>;
    list(gameId?: string, q?: string, status?: 'AVAILABLE' | 'SOLD', sort?: 'createdAtDesc' | 'createdAtAsc', take?: string, skip?: string): Promise<{
        message: string;
        items?: undefined;
        page?: undefined;
    } | {
        items: {
            id: string;
            status: import("@prisma/client").$Enums.GameKeyStatus;
            createdAt: Date;
            key: string;
            orderId: string | null;
        }[];
        page: {
            take: number;
            skip: number;
            total: number;
        };
        message?: undefined;
    }>;
    import(body: {
        gameId?: string;
        keysText?: string;
    }): Promise<{
        message: string;
        game?: undefined;
        stats?: undefined;
        sample?: undefined;
    } | {
        game: {
            id: string;
            title: string;
        };
        stats: {
            parsed: number;
            inserted: number;
            existedInDb: number;
            duplicatesInInput: number;
        };
        sample: {
            duplicatesInInput: string[];
            existedInDb: string[];
        };
        message?: undefined;
    }>;
}
