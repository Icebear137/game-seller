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
exports.AdminOrdersController = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const admin_token_guard_1 = require("../utils/admin-token.guard");
let AdminOrdersController = class AdminOrdersController {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async list(status, q, takeRaw, skipRaw) {
        const take = Math.min(Math.max(Number(takeRaw ?? 20) || 20, 1), 100);
        const skip = Math.max(Number(skipRaw ?? 0) || 0, 0);
        const query = q?.trim();
        const where = {};
        if (status && ['PENDING', 'PAID', 'FAILED'].includes(status)) {
            where.status = status;
        }
        if (query) {
            where.OR = [
                { id: { contains: query, mode: 'insensitive' } },
                { user: { email: { contains: query, mode: 'insensitive' } } },
            ];
        }
        const [items, total] = await Promise.all([
            this.prisma.order.findMany({
                where,
                orderBy: { createdAt: 'desc' },
                take,
                skip,
                select: {
                    id: true,
                    status: true,
                    paymentMethod: true,
                    totalPrice: true,
                    createdAt: true,
                    paidAt: true,
                    user: { select: { id: true, email: true, name: true } },
                    _count: { select: { items: true } },
                },
            }),
            this.prisma.order.count({ where }),
        ]);
        return {
            items,
            page: { take, skip, total },
        };
    }
    async detail(id) {
        const order = await this.prisma.order.findUnique({
            where: { id },
            select: {
                id: true,
                status: true,
                paymentMethod: true,
                totalPrice: true,
                createdAt: true,
                paidAt: true,
                user: { select: { id: true, email: true, name: true, image: true } },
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
exports.AdminOrdersController = AdminOrdersController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Query)('status')),
    __param(1, (0, common_1.Query)('q')),
    __param(2, (0, common_1.Query)('take')),
    __param(3, (0, common_1.Query)('skip')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, String]),
    __metadata("design:returntype", Promise)
], AdminOrdersController.prototype, "list", null);
__decorate([
    (0, common_1.Get)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], AdminOrdersController.prototype, "detail", null);
exports.AdminOrdersController = AdminOrdersController = __decorate([
    (0, common_1.UseGuards)(admin_token_guard_1.AdminTokenGuard),
    (0, common_1.Controller)('admin/orders'),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], AdminOrdersController);
//# sourceMappingURL=admin-orders.controller.js.map