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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.StripeController = void 0;
const stripe_1 = __importDefault(require("stripe"));
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const nextauth_jwt_guard_1 = require("../auth/nextauth-jwt.guard");
const game_stock_service_1 = require("../game-stock/game-stock.service");
const notifications_service_1 = require("../notifications/notifications.service");
const prisma_service_1 = require("../prisma/prisma.service");
function allocateDiscountByShare(itemTotals, subtotal, discountAmount) {
    if (subtotal <= 0 || discountAmount <= 0)
        return itemTotals.map(() => 0);
    const capped = Math.min(discountAmount, subtotal);
    const discounts = itemTotals.map((t) => Math.max(0, Math.floor((capped * t) / subtotal)));
    let used = discounts.reduce((s, x) => s + x, 0);
    let rem = capped - used;
    const order = itemTotals
        .map((t, i) => ({ t, i }))
        .sort((a, b) => b.t - a.t)
        .map((x) => x.i);
    let idx = 0;
    while (rem > 0 && order.length > 0) {
        const i = order[idx % order.length];
        discounts[i] += 1;
        used += 1;
        rem -= 1;
        idx += 1;
    }
    return discounts;
}
function mergeStripeCheckoutLineItems(lines) {
    const map = new Map();
    for (const line of lines) {
        const name = line.price_data.product_data.name;
        const unit = line.price_data.unit_amount;
        const key = `${name}\0${unit}`;
        const prev = map.get(key);
        if (prev) {
            prev.quantity += line.quantity;
        }
        else {
            map.set(key, {
                quantity: line.quantity,
                price_data: {
                    currency: line.price_data.currency,
                    unit_amount: unit,
                    product_data: { name },
                },
            });
        }
    }
    return Array.from(map.values());
}
let StripeController = class StripeController {
    config;
    prisma;
    notifications;
    gameStock;
    stripe;
    constructor(config, prisma, notifications, gameStock) {
        this.config = config;
        this.prisma = prisma;
        this.notifications = notifications;
        this.gameStock = gameStock;
        const key = this.config.get('STRIPE_SECRET_KEY');
        if (key)
            this.stripe = new stripe_1.default(key);
    }
    async createCheckoutSession(req, body) {
        const secret = this.config.get('STRIPE_SECRET_KEY');
        if (!secret || !this.stripe)
            return { message: 'Thiếu STRIPE_SECRET_KEY.' };
        const userId = req.user?.sub;
        if (!userId)
            return { message: 'Unauthorized.' };
        const items = body?.items ?? [];
        const couponCode = body?.couponCode?.trim().toUpperCase();
        const successUrl = body?.successUrl?.trim();
        const cancelUrl = body?.cancelUrl?.trim();
        if (!successUrl || !cancelUrl)
            return { message: 'Thiếu successUrl/cancelUrl.' };
        if (!Array.isArray(items) || items.length === 0)
            return { message: 'Chưa có items.' };
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            select: { id: true, email: true, status: true },
        });
        if (!user)
            return { message: 'User không tồn tại (hãy đăng nhập trước).' };
        if (user.status === 'BANNED')
            return { message: 'User bị khoá.' };
        const gameIds = items.map((i) => i.gameId);
        const games = await this.prisma.game.findMany({
            where: { id: { in: gameIds } },
            select: {
                id: true,
                title: true,
                price: true,
                discountPrice: true,
                stock: true,
            },
        });
        const byId = new Map(games.map((g) => [g.id, g]));
        const availCounts = await this.prisma.gameKey.groupBy({
            by: ['gameId'],
            where: { gameId: { in: gameIds }, status: 'AVAILABLE' },
            _count: { _all: true },
        });
        const availByGameId = new Map(availCounts.map((x) => [x.gameId, x._count._all]));
        let subtotal = 0;
        const snapshot = [];
        for (const it of items) {
            const qty = Math.max(1, Math.floor(Number(it.qty) || 1));
            const g = byId.get(it.gameId);
            if (!g)
                return { message: `Game không tồn tại: ${it.gameId}` };
            const available = availByGameId.get(it.gameId) ?? 0;
            if (available < qty) {
                return {
                    message: `Không đủ key AVAILABLE cho game: ${g.title}. Còn: ${available}`,
                };
            }
            const unit = g.discountPrice ?? g.price;
            subtotal += unit * qty;
            snapshot.push({
                gameId: g.id,
                title: g.title,
                unitPrice: Math.round(unit),
                qty,
            });
        }
        let discountAmount = 0;
        let appliedCode = null;
        if (couponCode) {
            const coupon = await this.prisma.coupon.findUnique({
                where: { code: couponCode },
            });
            if (!coupon)
                return { message: 'Coupon không tồn tại.' };
            if (coupon.expireAt.getTime() < Date.now())
                return { message: 'Coupon đã hết hạn.' };
            if (coupon.usedCount >= coupon.maxUsage)
                return { message: 'Coupon đã hết lượt dùng.' };
            const raw = coupon.discountType === 'PERCENT'
                ? Math.round((subtotal * coupon.discountValue) / 100)
                : Math.round(coupon.discountValue);
            discountAmount = Math.min(subtotal, Math.max(0, raw));
            if (discountAmount <= 0) {
                return { message: 'Coupon không áp dụng được cho đơn hàng này (giảm giá = 0).' };
            }
            appliedCode = coupon.code;
        }
        const totalPrice = Math.max(0, subtotal - discountAmount);
        if (totalPrice <= 0)
            return { message: 'Tổng thanh toán không hợp lệ (<= 0).' };
        const order = await this.prisma.order.create({
            data: {
                userId: user.id,
                status: 'PENDING',
                paymentMethod: 'STRIPE',
                subtotal,
                discountAmount,
                couponCode: appliedCode,
                totalPrice: totalPrice,
                itemsSnapshot: snapshot,
            },
            select: { id: true },
        });
        const itemTotals = snapshot.map((it) => Math.round(it.unitPrice) * it.qty);
        const discounts = allocateDiscountByShare(itemTotals, subtotal, discountAmount);
        const lineItems = [];
        for (let i = 0; i < snapshot.length; i++) {
            const it = snapshot[i];
            const total = itemTotals[i] ?? 0;
            const off = discounts[i] ?? 0;
            const after = Math.max(0, total - off);
            const qty = Math.max(1, Math.floor(Number(it.qty) || 1));
            const base = Math.floor(after / qty);
            let rem = after - base * qty;
            for (let k = 0; k < qty; k++) {
                const unit = base + (rem > 0 ? 1 : 0);
                if (rem > 0)
                    rem -= 1;
                if (unit <= 0)
                    continue;
                lineItems.push({
                    quantity: 1,
                    price_data: {
                        currency: 'vnd',
                        unit_amount: unit,
                        product_data: { name: it.title },
                    },
                });
            }
        }
        if (lineItems.length === 0) {
            await this.prisma.order.update({
                where: { id: order.id },
                data: { status: 'FAILED' },
            });
            return { message: 'Không tạo được line items hợp lệ cho Stripe.' };
        }
        const mergedLineItems = mergeStripeCheckoutLineItems(lineItems);
        let session;
        try {
            session = await this.stripe.checkout.sessions.create({
                mode: 'payment',
                payment_method_types: ['card'],
                line_items: mergedLineItems,
                success_url: `${successUrl}?session_id={CHECKOUT_SESSION_ID}`,
                cancel_url: cancelUrl,
                customer_email: user.email,
                metadata: {
                    orderId: order.id,
                    userId: user.id,
                    couponCode: appliedCode ?? '',
                    discountAmount: String(discountAmount ?? 0),
                    subtotal: String(subtotal ?? 0),
                },
            });
        }
        catch {
            await this.prisma.order.update({
                where: { id: order.id },
                data: { status: 'FAILED' },
            });
            throw new common_1.BadRequestException('Không tạo được Stripe session. Vui lòng thử lại.');
        }
        await this.prisma.order.update({
            where: { id: order.id },
            data: { stripeSessionId: session.id },
        });
        return {
            checkoutUrl: session.url,
            orderId: order.id,
            sessionId: session.id,
        };
    }
    async webhook(req, signature) {
        const secret = this.config.get('STRIPE_WEBHOOK_SECRET');
        const apiKey = this.config.get('STRIPE_SECRET_KEY');
        if (!apiKey)
            throw new common_1.BadRequestException('Thiếu STRIPE_SECRET_KEY.');
        if (!secret)
            throw new common_1.BadRequestException('Thiếu STRIPE_WEBHOOK_SECRET.');
        if (!signature)
            throw new common_1.BadRequestException('Thiếu stripe-signature.');
        const stripe = new stripe_1.default(apiKey);
        let event;
        try {
            event = stripe.webhooks.constructEvent(req.body, signature, secret);
        }
        catch (e) {
            const msg = e instanceof Error ? e.message : 'Unknown error';
            throw new common_1.BadRequestException(`Webhook signature invalid: ${msg}`);
        }
        const type = typeof event.type === 'string'
            ? event.type
            : null;
        if (type === 'checkout.session.completed') {
            const dataObj = event?.data?.object;
            const session = dataObj;
            const orderId = session?.metadata && typeof session.metadata.orderId === 'string'
                ? session.metadata.orderId
                : null;
            const userId = session?.metadata && typeof session.metadata.userId === 'string'
                ? session.metadata.userId
                : null;
            const sessionId = typeof session?.id === 'string' ? session.id : null;
            if (!orderId || !userId || !sessionId)
                return { ok: true };
            let payOutcome = 'skipped';
            let stockPrevByGame = null;
            try {
                const txnResult = await this.prisma.$transaction(async (tx) => {
                    const existing = await tx.order.findUnique({
                        where: { id: orderId },
                        select: { status: true, itemsSnapshot: true, couponCode: true },
                    });
                    if (!existing)
                        return { outcome: 'skipped', prevAvailableByGame: null };
                    if (existing.status === 'PAID')
                        return { outcome: 'skipped', prevAvailableByGame: null };
                    const order = await tx.order.update({
                        where: { id: orderId },
                        data: {
                            status: 'PAID',
                            paidAt: new Date(),
                            paymentMethod: 'STRIPE',
                            stripeSessionId: sessionId,
                        },
                        select: { id: true },
                    });
                    await tx.transaction.create({
                        data: {
                            orderId: order.id,
                            userId,
                            provider: 'STRIPE',
                            transactionId: sessionId,
                            amount: typeof session.amount_total === 'number'
                                ? session.amount_total
                                : 0,
                            status: 'SUCCESS',
                            rawResponse: session,
                        },
                    });
                    if (existing.couponCode) {
                        const c = await tx.coupon.findUnique({
                            where: { code: existing.couponCode },
                            select: { usedCount: true, maxUsage: true },
                        });
                        if (c && c.usedCount < c.maxUsage) {
                            await tx.coupon.update({
                                where: { code: existing.couponCode },
                                data: { usedCount: { increment: 1 } },
                            });
                        }
                    }
                    const snapshot = (existing.itemsSnapshot ??
                        []);
                    const affectedGameIds = Array.from(new Set(snapshot.map((s) => s.gameId)));
                    const prevAvailableByGame = new Map();
                    for (const gid of affectedGameIds) {
                        prevAvailableByGame.set(gid, await tx.gameKey.count({
                            where: { gameId: gid, status: 'AVAILABLE' },
                        }));
                    }
                    for (const it of snapshot) {
                        for (let i = 0; i < it.qty; i++) {
                            const keyRow = await tx.gameKey.findFirst({
                                where: { gameId: it.gameId, status: 'AVAILABLE' },
                                select: { id: true, key: true },
                            });
                            if (!keyRow) {
                                throw new Error('OutOfStock');
                            }
                            await tx.gameKey.update({
                                where: { id: keyRow.id },
                                data: { status: 'SOLD', orderId: order.id },
                            });
                            await tx.orderItem.create({
                                data: {
                                    orderId: order.id,
                                    gameId: it.gameId,
                                    title: it.title,
                                    price: it.unitPrice,
                                    key: keyRow.key,
                                },
                            });
                        }
                    }
                    return { outcome: 'paid', prevAvailableByGame };
                });
                payOutcome = txnResult.outcome;
                if (txnResult.outcome === 'paid' && txnResult.prevAvailableByGame) {
                    stockPrevByGame = txnResult.prevAvailableByGame;
                }
            }
            catch {
                await this.prisma.order.update({
                    where: { id: orderId },
                    data: { status: 'FAILED' },
                });
                await this.notifications.notifyOrderFailed(userId, orderId);
            }
            if (payOutcome === 'paid' && stockPrevByGame) {
                for (const [gid, prev] of stockPrevByGame) {
                    await this.gameStock.finalizeStockAfterKeyChange(gid, prev);
                }
                await this.notifications.notifyOrderPaid(userId, orderId);
            }
        }
        return { received: true };
    }
};
exports.StripeController = StripeController;
__decorate([
    (0, common_1.Post)('checkout-session'),
    (0, common_1.UseGuards)(nextauth_jwt_guard_1.NextAuthJwtGuard),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], StripeController.prototype, "createCheckoutSession", null);
__decorate([
    (0, common_1.Post)('webhook'),
    (0, common_1.HttpCode)(200),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Headers)('stripe-signature')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], StripeController.prototype, "webhook", null);
exports.StripeController = StripeController = __decorate([
    (0, common_1.Controller)('stripe'),
    __metadata("design:paramtypes", [config_1.ConfigService,
        prisma_service_1.PrismaService,
        notifications_service_1.NotificationsService,
        game_stock_service_1.GameStockService])
], StripeController);
//# sourceMappingURL=stripe.controller.js.map