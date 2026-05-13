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
exports.MeReviewsController = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../prisma/prisma.service");
const nextauth_jwt_guard_1 = require("../auth/nextauth-jwt.guard");
const rating_agg_1 = require("../store/rating-agg");
let MeReviewsController = class MeReviewsController {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async myReviews(req) {
        const userId = req.user?.sub;
        if (!userId)
            return { items: [] };
        const items = await this.prisma.review.findMany({
            where: { userId },
            orderBy: { updatedAt: 'desc' },
            take: 50,
            select: {
                id: true,
                rating: true,
                content: true,
                createdAt: true,
                updatedAt: true,
                game: { select: { id: true, title: true, slug: true, coverUrl: true } },
            },
        });
        return { items };
    }
    async eligibility(req, gameId) {
        const userId = req.user?.sub;
        if (!userId)
            return { canReview: false, reason: 'UNAUTHORIZED' };
        const id = gameId.trim();
        if (!id)
            return { canReview: false, reason: 'INVALID_GAME' };
        const purchased = await this.prisma.orderItem.findFirst({
            where: { gameId: id, order: { userId, status: 'PAID' } },
            select: { id: true },
        });
        return {
            canReview: Boolean(purchased),
            reason: purchased ? null : 'NOT_PURCHASED',
        };
    }
    async myReviewForGame(req, gameId) {
        const userId = req.user?.sub;
        if (!userId)
            return { review: null };
        const id = gameId.trim();
        if (!id)
            return { review: null };
        const review = await this.prisma.review.findUnique({
            where: { userId_gameId: { userId, gameId: id } },
            select: {
                id: true,
                rating: true,
                content: true,
                createdAt: true,
                updatedAt: true,
            },
        });
        return { review };
    }
    async createOrUpdate(req, body) {
        const userId = req.user?.sub;
        if (!userId)
            return { message: 'Unauthorized' };
        const gameId = body?.gameId?.trim();
        const rating = Math.floor(Number(body?.rating));
        const content = body?.content === null ? null : body?.content?.trim() || null;
        if (!gameId)
            return { message: 'Thiếu gameId.' };
        if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
            return { message: 'Rating không hợp lệ (1-5).' };
        }
        if (content && content.length > 2000) {
            return { message: 'Nội dung quá dài (tối đa 2000 ký tự).' };
        }
        const purchased = await this.prisma.orderItem.findFirst({
            where: { gameId, order: { userId, status: 'PAID' } },
            select: { id: true },
        });
        if (!purchased)
            return { message: 'Bạn cần mua game trước khi review.' };
        const review = await this.prisma.review.upsert({
            where: { userId_gameId: { userId, gameId } },
            create: { userId, gameId, rating, content, isHidden: false },
            update: { rating, content, isHidden: false },
            select: {
                id: true,
                rating: true,
                content: true,
                createdAt: true,
                updatedAt: true,
            },
        });
        await (0, rating_agg_1.recomputeGameRatingAgg)(this.prisma, gameId);
        return { review };
    }
    async remove(req, id) {
        const userId = req.user?.sub;
        if (!userId)
            return { message: 'Unauthorized' };
        const before = await this.prisma.review.findFirst({
            where: { id, userId },
            select: { gameId: true },
        });
        await this.prisma.review.deleteMany({ where: { id, userId } });
        if (before?.gameId) {
            await (0, rating_agg_1.recomputeGameRatingAgg)(this.prisma, before.gameId);
        }
        return { ok: true };
    }
};
exports.MeReviewsController = MeReviewsController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], MeReviewsController.prototype, "myReviews", null);
__decorate([
    (0, common_1.Get)('eligibility/:gameId'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('gameId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], MeReviewsController.prototype, "eligibility", null);
__decorate([
    (0, common_1.Get)('by-game/:gameId'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('gameId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], MeReviewsController.prototype, "myReviewForGame", null);
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], MeReviewsController.prototype, "createOrUpdate", null);
__decorate([
    (0, common_1.Delete)(':id'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], MeReviewsController.prototype, "remove", null);
exports.MeReviewsController = MeReviewsController = __decorate([
    (0, common_1.UseGuards)(nextauth_jwt_guard_1.NextAuthJwtGuard),
    (0, common_1.Controller)('me/reviews'),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], MeReviewsController);
//# sourceMappingURL=me-reviews.controller.js.map