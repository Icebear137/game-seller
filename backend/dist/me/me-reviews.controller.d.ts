import { PrismaService } from '../prisma/prisma.service';
type AuthedReq = {
    user?: {
        sub?: string;
    };
};
export declare class MeReviewsController {
    private readonly prisma;
    constructor(prisma: PrismaService);
    myReviews(req: AuthedReq): Promise<{
        items: {
            game: {
                id: string;
                title: string;
                slug: string;
                coverUrl: string | null;
            };
            id: string;
            createdAt: Date;
            updatedAt: Date;
            rating: number;
            content: string | null;
        }[];
    }>;
    eligibility(req: AuthedReq, gameId: string): Promise<{
        canReview: boolean;
        reason: string | null;
    }>;
    myReviewForGame(req: AuthedReq, gameId: string): Promise<{
        review: {
            id: string;
            createdAt: Date;
            updatedAt: Date;
            rating: number;
            content: string | null;
        } | null;
    }>;
    createOrUpdate(req: AuthedReq, body: {
        gameId?: string;
        rating?: number;
        content?: string | null;
    } | undefined): Promise<{
        message: string;
        review?: undefined;
    } | {
        review: {
            id: string;
            createdAt: Date;
            updatedAt: Date;
            rating: number;
            content: string | null;
        };
        message?: undefined;
    }>;
    remove(req: AuthedReq, id: string): Promise<{
        message: string;
        ok?: undefined;
    } | {
        ok: boolean;
        message?: undefined;
    }>;
}
export {};
