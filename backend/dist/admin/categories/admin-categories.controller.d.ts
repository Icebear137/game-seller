import { PrismaService } from '../../prisma/prisma.service';
export declare class AdminCategoriesController {
    private readonly prisma;
    constructor(prisma: PrismaService);
    list(q?: string, sort?: 'nameAsc' | 'nameDesc', take?: string, skip?: string): Promise<{
        items: {
            name: string;
            id: string;
            slug: string;
            parentId: string | null;
        }[];
        page: {
            take: number;
            skip: number;
            total: number;
        };
    }>;
    create(body: {
        name?: string;
        slug?: string;
        parentId?: string | null;
    } | undefined): Promise<{
        message: string;
        category?: undefined;
    } | {
        category: {
            name: string;
            id: string;
            slug: string;
            parentId: string | null;
        };
        message?: undefined;
    }>;
    update(id: string, body: {
        name?: string;
        slug?: string;
        parentId?: string | null;
    } | undefined): Promise<{
        message: string;
        category?: undefined;
    } | {
        category: {
            name: string;
            id: string;
            slug: string;
            parentId: string | null;
        };
        message?: undefined;
    }>;
    remove(id: string): Promise<{
        ok: boolean;
    }>;
}
