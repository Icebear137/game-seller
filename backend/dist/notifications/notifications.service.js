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
Object.defineProperty(exports, "__esModule", { value: true });
exports.NotificationsService = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const email_service_1 = require("../email/email.service");
const prisma_service_1 = require("../prisma/prisma.service");
function computeEffectivePrice(price, discountPrice) {
    if (discountPrice != null && discountPrice < price)
        return discountPrice;
    return price;
}
function bucketDay(ts = Date.now()) {
    const d = new Date(ts);
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    return `${y}${m}${day}`;
}
function makeDedupeKey(input) {
    const b = input.bucket ?? bucketDay();
    return `${b}:${input.userId}:${input.type}:${input.entity}`;
}
let NotificationsService = class NotificationsService {
    prisma;
    email;
    constructor(prisma, email) {
        this.prisma = prisma;
        this.email = email;
    }
    defaultTypesEnabled() {
        const o = {};
        for (const t of Object.values(client_1.NotificationType)) {
            o[t] = true;
        }
        o[client_1.NotificationType.ACCOUNT_BANNED] = true;
        return o;
    }
    mergeTypesFromRaw(raw) {
        const out = this.defaultTypesEnabled();
        if (!raw || typeof raw !== 'object')
            return out;
        const types = raw.types;
        if (!types || typeof types !== 'object')
            return out;
        for (const [k, v] of Object.entries(types)) {
            if (v === false &&
                k in out &&
                k !== client_1.NotificationType.ACCOUNT_BANNED) {
                out[k] = false;
            }
        }
        out[client_1.NotificationType.ACCOUNT_BANNED] = true;
        return out;
    }
    emailPrefsFromRaw(raw) {
        const def = { orders: false, wishlist: false, security: false };
        if (!raw || typeof raw !== 'object')
            return def;
        const e = raw.email;
        if (!e || typeof e !== 'object')
            return def;
        return {
            orders: Boolean(e.orders),
            wishlist: Boolean(e.wishlist),
            security: Boolean(e.security),
        };
    }
    async loadTypeMaps(userIds) {
        const uniq = [...new Set(userIds)];
        const result = new Map();
        if (uniq.length === 0)
            return result;
        const users = await this.prisma.user.findMany({
            where: { id: { in: uniq } },
            select: { id: true, notificationPrefs: true },
        });
        for (const u of users) {
            result.set(u.id, this.mergeTypesFromRaw(u.notificationPrefs));
        }
        for (const id of uniq) {
            if (!result.has(id))
                result.set(id, this.mergeTypesFromRaw(null));
        }
        return result;
    }
    async createManyFiltered(rows) {
        if (rows.length === 0)
            return;
        const maps = await this.loadTypeMaps(rows.map((r) => r.userId));
        const filtered = rows.filter((r) => {
            const m = maps.get(r.userId);
            if (!m)
                return true;
            return m[r.type] !== false;
        });
        if (filtered.length === 0)
            return;
        await this.prisma.notification.createMany({
            data: filtered,
            skipDuplicates: true,
        });
    }
    async notifyWishlistPriceDrop(gameId, gameTitle, slug, oldPrice, oldDiscount, newPrice, newDiscount) {
        const oldEff = computeEffectivePrice(oldPrice, oldDiscount);
        const newEff = computeEffectivePrice(newPrice, newDiscount);
        if (newEff >= oldEff)
            return;
        const rows = await this.prisma.wishlist.findMany({
            where: { gameId },
            select: { userId: true },
        });
        if (rows.length === 0)
            return;
        const title = `${gameTitle} đang giảm giá`;
        const body = `Giá hiện tại thấp hơn trước. Xem chi tiết trên cửa hàng.`;
        await this.createManyFiltered(rows.map((r) => ({
            userId: r.userId,
            type: client_1.NotificationType.WISHLIST_SALE,
            title,
            body,
            gameId,
            metadata: { slug, oldEffective: oldEff, newEffective: newEff },
            dedupeKey: makeDedupeKey({
                userId: r.userId,
                type: client_1.NotificationType.WISHLIST_SALE,
                entity: `game:${gameId}:price-drop`,
            }),
        })));
        if (this.email.isConfigured()) {
            const users = await this.prisma.user.findMany({
                where: { id: { in: rows.map((x) => x.userId) } },
                select: { id: true, email: true, notificationPrefs: true },
            });
            for (const u of users) {
                const ep = this.emailPrefsFromRaw(u.notificationPrefs);
                if (!ep.wishlist)
                    continue;
                await this.email.sendText({
                    to: u.email,
                    subject: `[Game Seller] ${title}`,
                    text: `${body}${slug ? `\nSlug cửa hàng: ${slug}` : ''}`,
                });
            }
        }
    }
    async notifyUserBanned(userId) {
        await this.createManyFiltered([
            {
                userId,
                type: client_1.NotificationType.ACCOUNT_BANNED,
                title: 'Tài khoản bị khoá',
                body: 'Tài khoản của bạn đã bị khoá. Bạn không thể mua hàng cho đến khi được mở lại.',
                dedupeKey: makeDedupeKey({
                    userId,
                    type: client_1.NotificationType.ACCOUNT_BANNED,
                    entity: `account:banned`,
                }),
            },
        ]);
        if (this.email.isConfigured()) {
            const u = await this.prisma.user.findUnique({
                where: { id: userId },
                select: { email: true, notificationPrefs: true },
            });
            if (u &&
                this.emailPrefsFromRaw(u.notificationPrefs).security) {
                await this.email.sendText({
                    to: u.email,
                    subject: '[Game Seller] Tài khoản bị khoá',
                    text: 'Tài khoản của bạn đã bị khoá. Bạn không thể mua hàng cho đến khi được mở lại.',
                });
            }
        }
    }
    async notifyOrderPaid(userId, orderId) {
        await this.createManyFiltered([
            {
                userId,
                type: client_1.NotificationType.ORDER_PAID,
                title: 'Thanh toán thành công — key đã sẵn sàng',
                body: 'Đơn đã được xác nhận. Mở chi tiết đơn để sao chép key game (mục Key đã nhận).',
                metadata: {
                    orderId,
                    deepLink: `/orders/${orderId}`,
                },
                dedupeKey: makeDedupeKey({
                    userId,
                    type: client_1.NotificationType.ORDER_PAID,
                    entity: `order:${orderId}`,
                }),
            },
        ]);
        if (this.email.isConfigured()) {
            const u = await this.prisma.user.findUnique({
                where: { id: userId },
                select: { email: true, notificationPrefs: true },
            });
            if (u && this.emailPrefsFromRaw(u.notificationPrefs).orders) {
                await this.email.sendText({
                    to: u.email,
                    subject: '[Game Seller] Thanh toán thành công',
                    text: `Đơn ${orderId.slice(0, 8)}… đã thanh toán. Xem key tại: (đăng nhập) /orders/${orderId}`,
                });
            }
        }
    }
    async notifyOrderFailed(userId, orderId) {
        await this.createManyFiltered([
            {
                userId,
                type: client_1.NotificationType.ORDER_FAILED,
                title: 'Thanh toán chưa hoàn tất',
                body: 'Đơn không thành công (hết key hoặc lỗi thanh toán). Vào giỏ hàng và thử lại.',
                metadata: {
                    orderId,
                    deepLink: `/orders/${orderId}`,
                },
                dedupeKey: makeDedupeKey({
                    userId,
                    type: client_1.NotificationType.ORDER_FAILED,
                    entity: `order:${orderId}`,
                }),
            },
        ]);
        if (this.email.isConfigured()) {
            const u = await this.prisma.user.findUnique({
                where: { id: userId },
                select: { email: true, notificationPrefs: true },
            });
            if (u && this.emailPrefsFromRaw(u.notificationPrefs).orders) {
                await this.email.sendText({
                    to: u.email,
                    subject: '[Game Seller] Thanh toán chưa hoàn tất',
                    text: `Đơn ${orderId.slice(0, 8)}… chưa hoàn tất. Kiểm tra lại giỏ hàng hoặc /orders/${orderId}`,
                });
            }
        }
    }
    async notifyReviewHidden(userId, gameTitle, slug) {
        await this.createManyFiltered([
            {
                userId,
                type: client_1.NotificationType.REVIEW_HIDDEN,
                title: 'Đánh giá đã bị ẩn',
                body: `Đánh giá của bạn cho «${gameTitle}» không còn hiển thị công khai.`,
                metadata: { slug },
                dedupeKey: makeDedupeKey({
                    userId,
                    type: client_1.NotificationType.REVIEW_HIDDEN,
                    entity: `review:${slug}:hidden`,
                }),
            },
        ]);
    }
    async notifyReviewVisible(userId, gameTitle, slug) {
        await this.createManyFiltered([
            {
                userId,
                type: client_1.NotificationType.REVIEW_VISIBLE,
                title: 'Đánh giá được hiển thị lại',
                body: `Đánh giá của bạn cho «${gameTitle}» đã được hiển thị trên cửa hàng.`,
                metadata: { slug },
                dedupeKey: makeDedupeKey({
                    userId,
                    type: client_1.NotificationType.REVIEW_VISIBLE,
                    entity: `review:${slug}:visible`,
                }),
            },
        ]);
    }
    async notifyWishlistOutOfStock(gameId, gameTitle, slug) {
        const rows = await this.prisma.wishlist.findMany({
            where: { gameId },
            select: { userId: true },
        });
        if (rows.length === 0)
            return;
        await this.createManyFiltered(rows.map((r) => ({
            userId: r.userId,
            type: client_1.NotificationType.WISHLIST_OUT_OF_STOCK,
            title: `${gameTitle} tạm hết hàng`,
            body: 'Game trong danh sách yêu thích của bạn hiện không còn key.',
            gameId,
            metadata: { slug },
            dedupeKey: makeDedupeKey({
                userId: r.userId,
                type: client_1.NotificationType.WISHLIST_OUT_OF_STOCK,
                entity: `game:${gameId}:oos`,
            }),
        })));
    }
    async notifyWishlistBackInStock(gameId, gameTitle, slug) {
        const rows = await this.prisma.wishlist.findMany({
            where: { gameId },
            select: { userId: true },
        });
        if (rows.length === 0)
            return;
        await this.createManyFiltered(rows.map((r) => ({
            userId: r.userId,
            type: client_1.NotificationType.WISHLIST_BACK_IN_STOCK,
            title: `${gameTitle} đã có hàng lại`,
            body: 'Game trong wishlist của bạn đã có thể mua.',
            gameId,
            metadata: { slug },
            dedupeKey: makeDedupeKey({
                userId: r.userId,
                type: client_1.NotificationType.WISHLIST_BACK_IN_STOCK,
                entity: `game:${gameId}:back`,
            }),
        })));
    }
    async notifyCouponExpiringSoon(code, expireAt) {
        const now = Date.now();
        const exp = expireAt.getTime();
        const week = 7 * 24 * 60 * 60 * 1000;
        if (exp <= now || exp > now + week)
            return;
        const rows = await this.prisma.order.findMany({
            where: { couponCode: code, status: 'PAID' },
            distinct: ['userId'],
            select: { userId: true },
        });
        if (rows.length === 0)
            return;
        const expireStr = expireAt.toLocaleString('vi-VN');
        await this.createManyFiltered(rows.map((r) => ({
            userId: r.userId,
            type: client_1.NotificationType.COUPON_EXPIRING_SOON,
            title: `Mã ${code} sắp hết hạn`,
            body: `Mã giảm giá hết hạn vào ${expireStr}. Hãy dùng kịp thời.`,
            metadata: { code },
            dedupeKey: makeDedupeKey({
                userId: r.userId,
                type: client_1.NotificationType.COUPON_EXPIRING_SOON,
                entity: `coupon:${code}`,
            }),
        })));
    }
    async broadcastSystem(params) {
        const users = await this.prisma.user.findMany({
            where: { status: 'ACTIVE' },
            select: { id: true },
        });
        const rows = users.map((u) => ({
            userId: u.id,
            type: client_1.NotificationType.SYSTEM_BROADCAST,
            title: params.title.trim(),
            body: params.body.trim(),
            metadata: { broadcastId: params.broadcastId },
            dedupeKey: makeDedupeKey({
                userId: u.id,
                type: client_1.NotificationType.SYSTEM_BROADCAST,
                entity: `broadcast:${params.broadcastId}`,
            }),
        }));
        await this.createManyFiltered(rows);
        return { sent: rows.length };
    }
    async getPrefsForUser(userId) {
        const u = await this.prisma.user.findUnique({
            where: { id: userId },
            select: { notificationPrefs: true },
        });
        const types = this.mergeTypesFromRaw(u?.notificationPrefs);
        const email = this.emailPrefsFromRaw(u?.notificationPrefs);
        return {
            types,
            email,
            emailConfigured: this.email.isConfigured(),
        };
    }
    async updatePrefsForUser(userId, body) {
        const current = await this.prisma.user.findUnique({
            where: { id: userId },
            select: { notificationPrefs: true },
        });
        const prev = (current?.notificationPrefs ?? {});
        const next = { ...prev };
        if (body.types) {
            next.types = { ...prev.types, ...body.types };
        }
        if (body.email) {
            next.email = { ...prev.email, ...body.email };
        }
        next.types = next.types ?? {};
        next.types[client_1.NotificationType.ACCOUNT_BANNED] = true;
        await this.prisma.user.update({
            where: { id: userId },
            data: { notificationPrefs: next },
        });
        return this.getPrefsForUser(userId);
    }
    async listForUser(params) {
        const take = Math.min(Math.max(params.take ?? 40, 1), 100);
        const [notifications, unreadCount] = await Promise.all([
            this.prisma.notification.findMany({
                where: { userId: params.userId },
                orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
                take: take + 1,
                ...(params.cursor
                    ? { cursor: { id: params.cursor }, skip: 1 }
                    : {}),
                select: {
                    id: true,
                    type: true,
                    title: true,
                    body: true,
                    readAt: true,
                    gameId: true,
                    metadata: true,
                    createdAt: true,
                },
            }),
            this.prisma.notification.count({
                where: { userId: params.userId, readAt: null },
            }),
        ]);
        const hasMore = notifications.length > take;
        const sliced = hasMore ? notifications.slice(0, take) : notifications;
        const nextCursor = hasMore ? sliced[sliced.length - 1]?.id ?? null : null;
        return { notifications: sliced, unreadCount, nextCursor };
    }
    async markRead(userId, notificationId) {
        const result = await this.prisma.notification.updateMany({
            where: { id: notificationId, userId },
            data: { readAt: new Date() },
        });
        return result.count > 0;
    }
    async markAllRead(userId) {
        await this.prisma.notification.updateMany({
            where: { userId, readAt: null },
            data: { readAt: new Date() },
        });
    }
};
exports.NotificationsService = NotificationsService;
exports.NotificationsService = NotificationsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        email_service_1.EmailService])
], NotificationsService);
//# sourceMappingURL=notifications.service.js.map