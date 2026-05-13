"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AdminGamesController = void 0;
const common_1 = require("@nestjs/common");
const notifications_service_1 = require("../../notifications/notifications.service");
const prisma_service_1 = require("../../prisma/prisma.service");
const admin_token_guard_1 = require("../utils/admin-token.guard");
const slug_1 = require("../utils/slug");
let AdminGamesController = class AdminGamesController {
    prisma;
    notifications;
    constructor(prisma, notifications) {
        this.prisma = prisma;
        this.notifications = notifications;
    }
    async list(q, status, sort, take, skip) {
        const takeN = Math.min(100, Math.max(1, Math.floor(Number(take ?? 20))));
        const skipN = Math.max(0, Math.floor(Number(skip ?? 0)));
        const query = q?.trim();
        const where = {};
        if (status && (status === 'DRAFT' || status === 'PUBLISHED'))
            where.status = status;
        if (query) {
            where.OR = [
                { title: { contains: query, mode: 'insensitive' } },
                { slug: { contains: query, mode: 'insensitive' } },
            ];
        }
        const orderBy = sort === 'createdAtAsc'
            ? { createdAt: 'asc' }
            : sort === 'titleAsc'
                ? { title: 'asc' }
                : sort === 'titleDesc'
                    ? { title: 'desc' }
                    : { createdAt: 'desc' };
        const [total, items] = await Promise.all([
            this.prisma.game.count({ where }),
            this.prisma.game.findMany({
                where,
                orderBy,
                take: takeN,
                skip: skipN,
                select: {
                    id: true,
                    title: true,
                    slug: true,
                    coverUrl: true,
                    price: true,
                    discountPrice: true,
                    stock: true,
                    status: true,
                    releaseAt: true,
                    createdAt: true,
                    updatedAt: true,
                },
            }),
        ]);
        return { items, page: { take: takeN, skip: skipN, total } };
    }
    async create(body) {
        const title = body?.title?.trim();
        const rawSlug = body?.slug?.trim();
        const description = body?.description?.trim() || null;
        const coverUrl = body?.coverUrl?.trim() || null;
        const price = Number(body?.price);
        const discountPrice = body?.discountPrice === null || body?.discountPrice === undefined
            ? null
            : Number(body.discountPrice);
        const status = body?.status ?? 'DRAFT';
        const releaseAt = body?.releaseAt ? new Date(body.releaseAt) : null;
        if (!title || !Number.isFinite(price) || price <= 0) {
            return { message: 'Thiếu title hoặc price không hợp lệ.' };
        }
        if (discountPrice !== null &&
            (!Number.isFinite(discountPrice) || discountPrice <= 0)) {
            return { message: 'discountPrice không hợp lệ.' };
        }
        if (discountPrice !== null && discountPrice >= price) {
            return { message: 'discountPrice phải nhỏ hơn price.' };
        }
        if (body?.releaseAt !== undefined) {
            if (releaseAt && Number.isNaN(releaseAt.getTime())) {
                return { message: 'releaseAt không hợp lệ.' };
            }
        }
        const baseSlug = (0, slug_1.slugify)(rawSlug || title);
        if (!baseSlug)
            return { message: 'Slug không hợp lệ.' };
        let slug = baseSlug;
        for (let i = 2; i < 50; i++) {
            const existed = await this.prisma.game.findUnique({ where: { slug } });
            if (!existed)
                break;
            slug = `${baseSlug}-${i}`;
        }
        const existedFinal = await this.prisma.game.findUnique({ where: { slug } });
        if (existedFinal)
            return { message: 'Slug đã tồn tại, hãy đổi slug.' };
        const game = await this.prisma.game.create({
            data: {
                title,
                slug,
                description,
                coverUrl,
                price,
                discountPrice,
                stock: 0,
                status,
                releaseAt,
            },
            select: {
                id: true,
                title: true,
                slug: true,
                coverUrl: true,
                price: true,
                discountPrice: true,
                stock: true,
                status: true,
                releaseAt: true,
                createdAt: true,
                updatedAt: true,
            },
        });
        return { game };
    }
    async update(id, body) {
        const data = {};
        if (body?.title !== undefined) {
            const title = body.title.trim();
            if (!title)
                return { message: 'Title không hợp lệ.' };
            data.title = title;
        }
        if (body?.description !== undefined) {
            data.description = body.description?.trim() || null;
        }
        if (body?.coverUrl !== undefined) {
            data.coverUrl = body.coverUrl?.trim() || null;
        }
        if (body?.price !== undefined) {
            const price = Number(body.price);
            if (!Number.isFinite(price) || price <= 0)
                return { message: 'Price không hợp lệ.' };
            data.price = price;
        }
        if (body?.discountPrice !== undefined) {
            const discountPrice = body.discountPrice === null ? null : Number(body.discountPrice);
            if (discountPrice !== null &&
                (!Number.isFinite(discountPrice) || discountPrice <= 0)) {
                return { message: 'discountPrice không hợp lệ.' };
            }
            data.discountPrice = discountPrice;
        }
        if (body?.releaseAt !== undefined) {
            if (body.releaseAt === null) {
                data.releaseAt = null;
            }
            else {
                const d = new Date(body.releaseAt);
                if (Number.isNaN(d.getTime()))
                    return { message: 'releaseAt không hợp lệ.' };
                data.releaseAt = d;
            }
        }
        if (body?.status !== undefined) {
            data.status = body.status;
        }
        if (body?.slug !== undefined) {
            const base = (0, slug_1.slugify)(body.slug);
            if (!base)
                return { message: 'Slug không hợp lệ.' };
            let slug = base;
            for (let i = 2; i < 50; i++) {
                const existed = await this.prisma.game.findUnique({ where: { slug } });
                if (!existed || existed.id === id)
                    break;
                slug = `${base}-${i}`;
            }
            const existedFinal = await this.prisma.game.findUnique({
                where: { slug },
            });
            if (existedFinal && existedFinal.id !== id)
                return { message: 'Slug đã tồn tại.' };
            data.slug = slug;
        }
        if (data.price !== undefined || data.discountPrice !== undefined) {
            const current = await this.prisma.game.findUnique({
                where: { id },
                select: { price: true, discountPrice: true },
            });
            if (!current)
                return { message: 'Not found' };
            const nextPrice = data.price ?? current.price;
            const nextDiscount = data.discountPrice ??
                current.discountPrice;
            if (nextDiscount !== null && nextDiscount >= nextPrice) {
                return { message: 'discountPrice phải nhỏ hơn price.' };
            }
        }
        const previous = await this.prisma.game.findUnique({
            where: { id },
            select: {
                price: true,
                discountPrice: true,
                title: true,
                slug: true,
            },
        });
        if (!previous)
            return { message: 'Not found' };
        const game = await this.prisma.game.update({
            where: { id },
            data,
            select: {
                id: true,
                title: true,
                slug: true,
                coverUrl: true,
                price: true,
                discountPrice: true,
                stock: true,
                status: true,
                releaseAt: true,
                createdAt: true,
                updatedAt: true,
            },
        });
        await this.notifications.notifyWishlistPriceDrop(game.id, game.title, game.slug, previous.price, previous.discountPrice, game.price, game.discountPrice);
        return { game };
    }
    async setCategories(id, body) {
        const categoryIds = Array.isArray(body?.categoryIds)
            ? body.categoryIds
                .filter((x) => typeof x === 'string' && x.trim())
                .map((x) => x.trim())
            : [];
        await this.prisma.$transaction(async (tx) => {
            await tx.gameCategory.deleteMany({ where: { gameId: id } });
            if (categoryIds.length > 0) {
                await tx.gameCategory.createMany({
                    data: categoryIds.map((categoryId) => ({ gameId: id, categoryId })),
                    skipDuplicates: true,
                });
            }
        });
        return { ok: true };
    }
    async remove(id) {
        const orderItemCount = await this.prisma.orderItem.count({
            where: { gameId: id },
        });
        if (orderItemCount > 0) {
            throw new common_1.ConflictException('Không thể xóa game đã có trong lịch sử đơn hàng. Hãy gỡ (unpublish) hoặc ẩn game thay vì xóa.');
        }
        await this.prisma.$transaction(async (tx) => {
            await tx.gameCategory.deleteMany({ where: { gameId: id } });
            await tx.cartItem.deleteMany({ where: { gameId: id } });
            await tx.wishlist.deleteMany({ where: { gameId: id } });
            await tx.review.deleteMany({ where: { gameId: id } });
            await tx.gameRatingAgg.deleteMany({ where: { gameId: id } });
            await tx.gameKey.deleteMany({ where: { gameId: id } });
            await tx.game.delete({ where: { id } });
        });
        return { ok: true };
    }
};
exports.AdminGamesController = AdminGamesController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Query)('q')),
    __param(1, (0, common_1.Query)('status')),
    __param(2, (0, common_1.Query)('sort')),
    __param(3, (0, common_1.Query)('take')),
    __param(4, (0, common_1.Query)('skip')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, String, String]),
    __metadata("design:returntype", Promise)
], AdminGamesController.prototype, "list", null);
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AdminGamesController.prototype, "create", null);
__decorate([
    (0, common_1.Patch)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], AdminGamesController.prototype, "update", null);
__decorate([
    (0, common_1.Patch)(':id/categories'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], AdminGamesController.prototype, "setCategories", null);
__decorate([
    (0, common_1.Delete)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], AdminGamesController.prototype, "remove", null);
exports.AdminGamesController = AdminGamesController = __decorate([
    (0, common_1.UseGuards)(admin_token_guard_1.AdminTokenGuard),
    (0, common_1.Controller)('admin/games'),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        notifications_service_1.NotificationsService])
], AdminGamesController);
//# sourceMappingURL=admin-games.controller.js.map