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
exports.MeWishlistController = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../prisma/prisma.service");
const nextauth_jwt_guard_1 = require("../auth/nextauth-jwt.guard");
let MeWishlistController = class MeWishlistController {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async ids(req) {
        const userId = req.user?.sub;
        if (!userId)
            return { ids: [] };
        const rows = await this.prisma.wishlist.findMany({
            where: { userId },
            select: { gameId: true },
            orderBy: { id: 'desc' },
        });
        return { ids: rows.map((r) => r.gameId) };
    }
    async list(req) {
        const userId = req.user?.sub;
        if (!userId)
            return { items: [] };
        const items = await this.prisma.wishlist.findMany({
            where: { userId },
            orderBy: { id: 'desc' },
            select: {
                id: true,
                game: {
                    select: {
                        id: true,
                        title: true,
                        slug: true,
                        coverUrl: true,
                        price: true,
                        discountPrice: true,
                        stock: true,
                        categories: {
                            select: {
                                category: { select: { id: true, name: true, slug: true } },
                            },
                        },
                    },
                },
            },
        });
        return {
            items: items.map((x) => ({ id: x.id, game: x.game })),
        };
    }
    async add(req, body) {
        const userId = req.user?.sub;
        const gameId = body?.gameId?.trim();
        if (!userId)
            return { message: 'Unauthorized' };
        if (!gameId)
            return { message: 'Thiếu gameId' };
        await this.prisma.wishlist.upsert({
            where: { userId_gameId: { userId, gameId } },
            create: { userId, gameId },
            update: {},
        });
        return { ok: true };
    }
    async remove(req, gameId) {
        const userId = req.user?.sub;
        if (!userId)
            return { message: 'Unauthorized' };
        await this.prisma.wishlist.deleteMany({
            where: { userId, gameId },
        });
        return { ok: true };
    }
};
exports.MeWishlistController = MeWishlistController;
__decorate([
    (0, common_1.Get)('ids'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], MeWishlistController.prototype, "ids", null);
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], MeWishlistController.prototype, "list", null);
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], MeWishlistController.prototype, "add", null);
__decorate([
    (0, common_1.Delete)(':gameId'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('gameId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], MeWishlistController.prototype, "remove", null);
exports.MeWishlistController = MeWishlistController = __decorate([
    (0, common_1.UseGuards)(nextauth_jwt_guard_1.NextAuthJwtGuard),
    (0, common_1.Controller)('me/wishlist'),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], MeWishlistController);
//# sourceMappingURL=me-wishlist.controller.js.map