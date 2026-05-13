import { PrismaService } from '../prisma/prisma.service';
type AuthedReq = {
    user?: {
        sub?: string;
    };
};
export declare class MeReviewVotesController {
    private readonly prisma;
    constructor(prisma: PrismaService);
    status(req: AuthedReq, idsRaw?: string): Promise<{
        votedIds: string[];
    }>;
    toggle(req: AuthedReq, body: {
        reviewId?: string;
    } | undefined): Promise<{
        message: string;
        voted?: undefined;
        helpfulCount?: undefined;
    } | {
        voted: boolean;
        helpfulCount: number;
        message?: undefined;
    }>;
}
export {};
