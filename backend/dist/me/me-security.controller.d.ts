import { PrismaService } from '../prisma/prisma.service';
type AuthedReq = {
    user?: {
        sub?: string;
    };
};
type ChangePasswordBody = {
    currentPassword?: string;
    newPassword?: string;
};
export declare class MeSecurityController {
    private readonly prisma;
    constructor(prisma: PrismaService);
    summary(req: AuthedReq): Promise<{
        email: string | null;
        hasPassword: boolean;
        providers: string[];
    }>;
    changePassword(req: AuthedReq, body: ChangePasswordBody): Promise<{
        ok: boolean;
    }>;
}
export {};
