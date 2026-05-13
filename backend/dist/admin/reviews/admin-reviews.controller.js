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
exports.AdminReviewsController = void 0;
const common_1 = require("@nestjs/common");
const notifications_service_1 = require("../../notifications/notifications.service");
const prisma_service_1 = require("../../prisma/prisma.service");
const admin_token_guard_1 = require("../utils/admin-token.guard");
const rating_agg_1 = require("../../store/rating-agg");
let AdminReviewsController = class AdminReviewsController {
    prisma;
    notifications;
    constructor(prisma, notifications) {
        this.prisma = prisma;
        this.notifications = notifications;
    }
    async list(q, gameId, hidden, take, skip) {
        const takeN = Math.min(100, Math.max(1, Math.floor(Number(take ?? 20))));
        const skipN = Math.max(0, Math.floor(Number(skip ?? 0)));
        const query = q?.trim();
        const gid = gameId?.trim();
        const where = {};
        if (gid)
            where.gameId = gid;
        if (hidden === 'yes')
            where.isHidden = true;
        else if (hidden === 'no')
            where.isHidden = false;
        if (query) {
            where.OR = [
                { content: { contains: query, mode: 'insensitive' } },
                { user: { email: { contains: query, mode: 'insensitive' } } },
                { game: { title: { contains: query, mode: 'insensitive' } } },
            ];
        }
        const [total, items] = await Promise.all([
            this.prisma.review.count({ where }),
            this.prisma.review.findMany({
                where,
                orderBy: { createdAt: 'desc' },
                take: takeN,
                skip: skipN,
                select: {
                    id: true,
                    rating: true,
                    content: true,
                    isHidden: true,
                    _count: { select: { helpfulVotes: true } },
                    createdAt: true,
                    updatedAt: true,
                    user: { select: { id: true, email: true, name: true } },
                    game: { select: { id: true, title: true, slug: true } },
                },
            }),
        ]);
        return {
            items: items.map((i) => ({
                ...i,
                helpfulCount: i._count.helpfulVotes,
            })),
            page: { take: takeN, skip: skipN, total },
        };
    }
    async resetHelpful(id) {
        const review = await this.prisma.review.findUnique({
            where: { id },
            select: { id: true, gameId: true },
        });
        if (!review)
            return { message: 'Review không tồn tại.' };
        await this.prisma.reviewHelpfulVote.deleteMany({ where: { reviewId: id } });
        return { ok: true };
    }
    async patchHidden(id, body) {
        if (typeof body?.isHidden !== 'boolean') {
            return { message: 'Thiếu isHidden (boolean).' };
        }
        try {
            const before = await this.prisma.review.findUnique({
                where: { id },
                select: {
                    isHidden: true,
                    userId: true,
                    game: { select: { title: true, slug: true } },
                },
            });
            if (!before)
                return { message: 'Review không tồn tại.' };
            const review = await this.prisma.review.update({
                where: { id },
                data: { isHidden: body.isHidden },
                select: {
                    id: true,
                    isHidden: true,
                    gameId: true,
                },
            });
            await (0, rating_agg_1.recomputeGameRatingAgg)(this.prisma, review.gameId);
            if (body.isHidden && !before.isHidden) {
                await this.notifications.notifyReviewHidden(before.userId, before.game.title, before.game.slug);
            }
            if (!body.isHidden && before.isHidden) {
                await this.notifications.notifyReviewVisible(before.userId, before.game.title, before.game.slug);
            }
            return { review };
        }
        catch {
            return { message: 'Không cập nhật được review.' };
        }
    }
};
exports.AdminReviewsController = AdminReviewsController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Query)('q')),
    __param(1, (0, common_1.Query)('gameId')),
    __param(2, (0, common_1.Query)('hidden')),
    __param(3, (0, common_1.Query)('take')),
    __param(4, (0, common_1.Query)('skip')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, String, String]),
    __metadata("design:returntype", Promise)
], AdminReviewsController.prototype, "list", null);
__decorate([
    (0, common_1.Post)(':id/reset-helpful'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], AdminReviewsController.prototype, "resetHelpful", null);
__decorate([
    (0, common_1.Patch)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], AdminReviewsController.prototype, "patchHidden", null);
exports.AdminReviewsController = AdminReviewsController = __decorate([
    (0, common_1.UseGuards)(admin_token_guard_1.AdminTokenGuard),
    (0, common_1.Controller)('admin/reviews'),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        notifications_service_1.NotificationsService])
], AdminReviewsController);
//# sourceMappingURL=admin-reviews.controller.js.map