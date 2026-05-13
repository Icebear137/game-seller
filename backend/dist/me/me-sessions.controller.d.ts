import { PrismaService } from '../prisma/prisma.service';
type AuthedReq = {
    user?: {
        sub?: string;
    };
};
export declare class MeSessionsController {
    private readonly prisma;
    constructor(prisma: PrismaService);
    list(req: AuthedReq): Promise<{
        sessions: {
            id: string;
            expires: Date;
        }[];
    }>;
    remove(req: AuthedReq, id: string): Promise<{
        ok: boolean;
    }>;
}
export {};
