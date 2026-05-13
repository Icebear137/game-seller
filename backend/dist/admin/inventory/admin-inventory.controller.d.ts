import { PrismaService } from '../../prisma/prisma.service';
export declare class AdminInventoryController {
    private readonly prisma;
    constructor(prisma: PrismaService);
    low(thresholdRaw?: string, takeRaw?: string): Promise<{
        threshold: number;
        take: number;
        items: {
            id: string;
            slug: string;
            title: string;
            status: "DRAFT" | "PUBLISHED";
            stock: number;
            available: number;
            sold: number;
            totalKeys: number;
            updatedAt: string;
        }[];
    }>;
}
