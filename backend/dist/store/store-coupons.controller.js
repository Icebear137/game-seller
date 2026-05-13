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
exports.StoreCouponsController = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../prisma/prisma.service");
let StoreCouponsController = class StoreCouponsController {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async preview(body) {
        const code = body?.code?.trim().toUpperCase();
        const subtotal = Math.max(0, Math.round(Number(body?.subtotal ?? 0)));
        if (!code)
            return { message: 'Thiếu code.' };
        if (!Number.isFinite(subtotal) || subtotal <= 0)
            return { message: 'subtotal không hợp lệ.' };
        const coupon = await this.prisma.coupon.findUnique({ where: { code } });
        if (!coupon)
            return { message: 'Coupon không tồn tại.' };
        if (coupon.expireAt.getTime() < Date.now())
            return { message: 'Coupon đã hết hạn.' };
        if (coupon.usedCount >= coupon.maxUsage)
            return { message: 'Coupon đã hết lượt dùng.' };
        const discountRaw = coupon.discountType === 'PERCENT'
            ? Math.round((subtotal * coupon.discountValue) / 100)
            : Math.round(coupon.discountValue);
        const discountAmount = Math.min(subtotal, Math.max(0, discountRaw));
        if (discountAmount <= 0) {
            return { message: 'Coupon không áp dụng được cho đơn hàng này (giảm giá = 0).' };
        }
        const total = Math.max(0, subtotal - discountAmount);
        return {
            ok: true,
            coupon: {
                code: coupon.code,
                discountType: coupon.discountType,
                discountValue: coupon.discountValue,
            },
            subtotal,
            discountAmount,
            total,
        };
    }
};
exports.StoreCouponsController = StoreCouponsController;
__decorate([
    (0, common_1.Post)('preview'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], StoreCouponsController.prototype, "preview", null);
exports.StoreCouponsController = StoreCouponsController = __decorate([
    (0, common_1.Controller)('store/coupons'),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], StoreCouponsController);
//# sourceMappingURL=store-coupons.controller.js.map