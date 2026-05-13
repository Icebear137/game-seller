import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
export declare class AdminPromoteController {
    private readonly prisma;
    private readonly config;
    constructor(prisma: PrismaService, config: ConfigService);
    promote(body: {
        email?: string;
        token?: string;
    } | undefined): Promise<{
        message: string;
        user?: undefined;
    } | {
        user: {
            id: string;
            email: string;
            role: import("@prisma/client").$Enums.UserRole;
        };
        message?: undefined;
    }>;
}
