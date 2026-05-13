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
exports.MeReviewVotesController = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../prisma/prisma.service");
const nextauth_jwt_guard_1 = require("../auth/nextauth-jwt.guard");
let MeReviewVotesController = class MeReviewVotesController {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async status(req, idsRaw) {
        const userId = req.user?.sub;
        if (!userId)
            return { votedIds: [] };
        const ids = (idsRaw ?? '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
            .slice(0, 200);
        if (ids.length === 0)
            return { votedIds: [] };
        const rows = await this.prisma.reviewHelpfulVote.findMany({
            where: { userId, reviewId: { in: ids } },
            select: { reviewId: true },
        });
        return { votedIds: rows.map((r) => r.reviewId) };
    }
    async toggle(req, body) {
        const userId = req.user?.sub;
        if (!userId)
            return { message: 'Unauthorized' };
        const reviewId = body?.reviewId?.trim();
        if (!reviewId)
            return { message: 'Thiếu reviewId.' };
        const review = await this.prisma.review.findUnique({
            where: { id: reviewId },
            select: { id: true },
        });
        if (!review)
            return { message: 'Review không tồn tại.' };
        const existed = await this.prisma.reviewHelpfulVote.findUnique({
            where: { reviewId_userId: { reviewId, userId } },
            select: { id: true },
        });
        if (existed) {
            await this.prisma.reviewHelpfulVote.delete({ where: { id: existed.id } });
        }
        else {
            await this.prisma.reviewHelpfulVote.create({
                data: { reviewId, userId },
            });
        }
        const helpfulCount = await this.prisma.reviewHelpfulVote.count({
            where: { reviewId },
        });
        return { voted: !existed, helpfulCount };
    }
};
exports.MeReviewVotesController = MeReviewVotesController;
__decorate([
    (0, common_1.Get)('status'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)('ids')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], MeReviewVotesController.prototype, "status", null);
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], MeReviewVotesController.prototype, "toggle", null);
exports.MeReviewVotesController = MeReviewVotesController = __decorate([
    (0, common_1.UseGuards)(nextauth_jwt_guard_1.NextAuthJwtGuard),
    (0, common_1.Controller)('me/review-votes'),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], MeReviewVotesController);
//# sourceMappingURL=me-review-votes.controller.js.map