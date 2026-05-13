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
exports.MeOrdersController = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../prisma/prisma.service");
const nextauth_jwt_guard_1 = require("../auth/nextauth-jwt.guard");
let MeOrdersController = class MeOrdersController {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async list(req) {
        const userId = req.user?.sub;
        if (!userId)
            return { items: [] };
        const items = await this.prisma.order.findMany({
            where: { userId },
            orderBy: { createdAt: 'desc' },
            take: 50,
            select: {
                id: true,
                status: true,
                paymentMethod: true,
                totalPrice: true,
                createdAt: true,
                paidAt: true,
                _count: { select: { items: true } },
            },
        });
        return { items };
    }
    async detail(req, id) {
        const userId = req.user?.sub;
        if (!userId)
            return { message: 'Unauthorized' };
        const order = await this.prisma.order.findFirst({
            where: { id, userId },
            select: {
                id: true,
                status: true,
                paymentMethod: true,
                subtotal: true,
                discountAmount: true,
                couponCode: true,
                totalPrice: true,
                createdAt: true,
                paidAt: true,
                itemsSnapshot: true,
                items: {
                    select: {
                        id: true,
                        title: true,
                        price: true,
                        key: true,
                        gameId: true,
                    },
                },
                transaction: {
                    select: {
                        id: true,
                        provider: true,
                        transactionId: true,
                        amount: true,
                        status: true,
                        createdAt: true,
                    },
                },
            },
        });
        if (!order)
            return { message: 'Not found' };
        return { order };
    }
};
exports.MeOrdersController = MeOrdersController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], MeOrdersController.prototype, "list", null);
__decorate([
    (0, common_1.Get)(':id'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], MeOrdersController.prototype, "detail", null);
exports.MeOrdersController = MeOrdersController = __decorate([
    (0, common_1.UseGuards)(nextauth_jwt_guard_1.NextAuthJwtGuard),
    (0, common_1.Controller)('me/orders'),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], MeOrdersController);
//# sourceMappingURL=me-orders.controller.js.map