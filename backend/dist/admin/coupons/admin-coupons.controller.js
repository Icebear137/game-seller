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
exports.AdminCouponsController = void 0;
const common_1 = require("@nestjs/common");
const notifications_service_1 = require("../../notifications/notifications.service");
const prisma_service_1 = require("../../prisma/prisma.service");
const admin_token_guard_1 = require("../utils/admin-token.guard");
let AdminCouponsController = class AdminCouponsController {
    prisma;
    notifications;
    constructor(prisma, notifications) {
        this.prisma = prisma;
        this.notifications = notifications;
    }
    async list(q, take, skip) {
        const query = q?.trim();
        const where = query
            ? { code: { contains: query.toUpperCase(), mode: 'insensitive' } }
            : {};
        const takeN = Math.min(100, Math.max(1, Math.floor(Number(take ?? 20))));
        const skipN = Math.max(0, Math.floor(Number(skip ?? 0)));
        const [total, items] = await Promise.all([
            this.prisma.coupon.count({ where }),
            this.prisma.coupon.findMany({
                where,
                orderBy: { createdAt: 'desc' },
                take: takeN,
                skip: skipN,
            }),
        ]);
        return { items, page: { take: takeN, skip: skipN, total } };
    }
    async create(body) {
        const code = body?.code?.trim().toUpperCase();
        const discountType = body?.discountType;
        const discountValue = Number(body?.discountValue);
        const maxUsage = Math.max(1, Math.floor(Number(body?.maxUsage ?? 1)));
        const expireAt = body?.expireAt ? new Date(body.expireAt) : null;
        if (!code)
            return { message: 'Thiếu code.' };
        if (!discountType || !['PERCENT', 'FIXED'].includes(discountType))
            return { message: 'discountType không hợp lệ.' };
        if (!Number.isFinite(discountValue) || discountValue <= 0)
            return { message: 'discountValue không hợp lệ.' };
        if (discountType === 'PERCENT' && discountValue > 100)
            return { message: 'PERCENT tối đa 100.' };
        if (!expireAt || Number.isNaN(expireAt.getTime()))
            return { message: 'expireAt không hợp lệ.' };
        const existed = await this.prisma.coupon.findUnique({ where: { code } });
        if (existed)
            return { message: 'Code đã tồn tại.' };
        const coupon = await this.prisma.coupon.create({
            data: {
                code,
                discountType,
                discountValue,
                maxUsage,
                expireAt,
            },
        });
        await this.notifications.notifyCouponExpiringSoon(coupon.code, coupon.expireAt);
        return { coupon };
    }
    async update(id, body) {
        const data = {};
        if (body?.discountType !== undefined) {
            if (!['PERCENT', 'FIXED'].includes(body.discountType)) {
                return { message: 'discountType không hợp lệ.' };
            }
            data.discountType = body.discountType;
        }
        if (body?.discountValue !== undefined) {
            const v = Number(body.discountValue);
            if (!Number.isFinite(v) || v <= 0)
                return { message: 'discountValue không hợp lệ.' };
            data.discountValue = v;
        }
        if (body?.maxUsage !== undefined) {
            const m = Math.max(1, Math.floor(Number(body.maxUsage)));
            data.maxUsage = m;
        }
        if (body?.expireAt !== undefined) {
            const d = new Date(body.expireAt);
            if (Number.isNaN(d.getTime()))
                return { message: 'expireAt không hợp lệ.' };
            data.expireAt = d;
        }
        const current = await this.prisma.coupon.findUnique({
            where: { id },
            select: { discountType: true, discountValue: true },
        });
        if (!current)
            return { message: 'Not found' };
        const nextType = data.discountType ?? current.discountType;
        const nextValue = data.discountValue ?? current.discountValue;
        if (nextType === 'PERCENT' && nextValue > 100)
            return { message: 'PERCENT tối đa 100.' };
        const coupon = await this.prisma.coupon.update({
            where: { id },
            data,
        });
        await this.notifications.notifyCouponExpiringSoon(coupon.code, coupon.expireAt);
        return { coupon };
    }
    async remove(id) {
        await this.prisma.coupon.delete({ where: { id } });
        return { ok: true };
    }
};
exports.AdminCouponsController = AdminCouponsController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Query)('q')),
    __param(1, (0, common_1.Query)('take')),
    __param(2, (0, common_1.Query)('skip')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String]),
    __metadata("design:returntype", Promise)
], AdminCouponsController.prototype, "list", null);
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AdminCouponsController.prototype, "create", null);
__decorate([
    (0, common_1.Patch)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], AdminCouponsController.prototype, "update", null);
__decorate([
    (0, common_1.Delete)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], AdminCouponsController.prototype, "remove", null);
exports.AdminCouponsController = AdminCouponsController = __decorate([
    (0, common_1.UseGuards)(admin_token_guard_1.AdminTokenGuard),
    (0, common_1.Controller)('admin/coupons'),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        notifications_service_1.NotificationsService])
], AdminCouponsController);
//# sourceMappingURL=admin-coupons.controller.js.map