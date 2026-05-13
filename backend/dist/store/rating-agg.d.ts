import type { PrismaService } from '../prisma/prisma.service';
export declare function recomputeGameRatingAgg(prisma: PrismaService, gameId: string): Promise<void>;
