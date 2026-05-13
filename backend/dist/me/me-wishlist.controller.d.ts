import { PrismaService } from '../prisma/prisma.service';
type AuthedReq = {
    user?: {
        sub?: string;
    };
};
export declare class MeWishlistController {
    private readonly prisma;
    constructor(prisma: PrismaService);
    ids(req: AuthedReq): Promise<{
        ids: string[];
    }>;
    list(req: AuthedReq): Promise<{
        items: {
            id: string;
            game: {
                id: string;
                title: string;
                slug: string;
                price: number;
                discountPrice: number | null;
                coverUrl: string | null;
                stock: number;
                categories: {
                    category: {
                        name: string;
                        id: string;
                        slug: string;
                    };
                }[];
            };
        }[];
    }>;
    add(req: AuthedReq, body: {
        gameId?: string;
    } | undefined): Promise<{
        message: string;
        ok?: undefined;
    } | {
        ok: boolean;
        message?: undefined;
    }>;
    remove(req: AuthedReq, gameId: string): Promise<{
        message: string;
        ok?: undefined;
    } | {
        ok: boolean;
        message?: undefined;
    }>;
}
export {};
