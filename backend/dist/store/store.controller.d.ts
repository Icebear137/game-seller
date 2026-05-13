import { PrismaService } from '../prisma/prisma.service';
export declare class StoreController {
    private readonly prisma;
    constructor(prisma: PrismaService);
    private mergeReviewSummaries;
    listGames(q?: string, categorySlug?: string, inStockRaw?: string, discountOnlyRaw?: string, minPriceRaw?: string, maxPriceRaw?: string, takeRaw?: string, skipRaw?: string, sortRaw?: string, minRatingRaw?: string): Promise<{
        games: ({
            id: string;
            title: string;
            slug: string;
            price: number;
            discountPrice: number | null;
            coverUrl: string | null;
            stock: number;
            releaseAt: Date | null;
            categories: {
                category: {
                    name: string;
                    id: string;
                    slug: string;
                };
            }[];
        } & {
            reviewSummary: {
                avgRating: number | null;
                totalReviews: number;
            };
        })[];
        page: {
            take: number;
            skip: number;
            total: number;
        };
    }>;
    featuredDiscounts(takeRaw?: string): Promise<{
        items: ({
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
        } & {
            reviewSummary: {
                avgRating: number | null;
                totalReviews: number;
            };
        })[];
    }>;
    featuredPopular(takeRaw?: string): Promise<{
        items: {
            purchaseCount: number;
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
            reviewSummary: {
                avgRating: number | null;
                totalReviews: number;
            };
        }[];
    }>;
    upcoming(takeRaw?: string): Promise<{
        items: ({
            id: string;
            title: string;
            slug: string;
            price: number;
            discountPrice: number | null;
            coverUrl: string | null;
            stock: number;
            releaseAt: Date | null;
            categories: {
                category: {
                    name: string;
                    id: string;
                    slug: string;
                };
            }[];
        } & {
            reviewSummary: {
                avgRating: number | null;
                totalReviews: number;
            };
        })[];
    }>;
    listCategories(): Promise<{
        categories: {
            name: string;
            id: string;
            _count: {
                games: number;
            };
            slug: string;
            parentId: string | null;
        }[];
    }>;
    gameDetail(slug: string): Promise<{
        message: string;
        game?: undefined;
    } | {
        game: {
            reviewSummary: {
                avgRating: number | null;
                totalReviews: number;
                histogram: Record<5 | 1 | 2 | 3 | 4, number>;
            };
            id: string;
            status: import("@prisma/client").$Enums.GameStatus;
            createdAt: Date;
            updatedAt: Date;
            title: string;
            slug: string;
            description: string | null;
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
        message?: undefined;
    }>;
    recommendations(slug: string, takeRaw?: string): Promise<{
        items: ({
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
        } & {
            reviewSummary: {
                avgRating: number | null;
                totalReviews: number;
            };
        })[];
    }>;
    listReviews(slug: string, takeRaw?: string, skipRaw?: string, sort?: 'newest' | 'ratingDesc' | 'ratingAsc' | 'helpfulDesc', starsRaw?: string, hasContentRaw?: string): Promise<{
        message: string;
        items?: undefined;
        page?: undefined;
    } | {
        items: {
            id: string;
            rating: number;
            content: string | null;
            helpfulCount: number;
            isVerifiedPurchase: boolean;
            createdAt: Date;
            updatedAt: Date;
            user: {
                name: string | null;
                id: string;
                image: string | null;
            };
        }[];
        page: {
            take: number;
            skip: number;
            total: number;
        };
        message?: undefined;
    }>;
    reviewSummary(slug: string): Promise<{
        message: string;
        avgRating?: undefined;
        totalReviews?: undefined;
        histogram?: undefined;
    } | {
        avgRating: number | null;
        totalReviews: number;
        histogram: Record<5 | 1 | 2 | 3 | 4, number>;
        message?: undefined;
    }>;
}
