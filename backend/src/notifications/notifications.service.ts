import { Injectable } from '@nestjs/common';
import { NotificationType } from '@prisma/client';

import { EmailService } from '../email/email.service';
import { PrismaService } from '../prisma/prisma.service';

function computeEffectivePrice(
  price: number,
  discountPrice: number | null,
): number {
  if (discountPrice != null && discountPrice < price) return discountPrice;
  return price;
}

function bucketDay(ts = Date.now()): string {
  const d = new Date(ts);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}${m}${day}`;
}

function makeDedupeKey(input: {
  userId: string;
  type: NotificationType;
  entity: string;
  bucket?: string;
}): string {
  const b = input.bucket ?? bucketDay();
  return `${b}:${input.userId}:${input.type}:${input.entity}`;
}

/** JSON lưu trong User.notificationPrefs */
export type StoredNotificationPrefs = {
  types?: Partial<Record<string, boolean>>;
  email?: {
    orders?: boolean;
    wishlist?: boolean;
    security?: boolean;
  };
};

type NotifRowInput = {
  userId: string;
  type: NotificationType;
  title: string;
  body: string | null;
  gameId?: string | null;
  metadata?: unknown;
  dedupeKey: string | null;
};

@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
  ) {}

  private defaultTypesEnabled(): Record<NotificationType, boolean> {
    const o = {} as Record<NotificationType, boolean>;
    for (const t of Object.values(NotificationType)) {
      o[t] = true;
    }
    o[NotificationType.ACCOUNT_BANNED] = true;
    return o;
  }

  /** Luôn bật: thông báo bảo mật bắt buộc. */
  private mergeTypesFromRaw(raw: unknown): Record<NotificationType, boolean> {
    const out = this.defaultTypesEnabled();
    if (!raw || typeof raw !== 'object') return out;
    const types = (raw as StoredNotificationPrefs).types;
    if (!types || typeof types !== 'object') return out;
    for (const [k, v] of Object.entries(types)) {
      if (
        v === false &&
        k in out &&
        k !== NotificationType.ACCOUNT_BANNED
      ) {
        out[k as NotificationType] = false;
      }
    }
    out[NotificationType.ACCOUNT_BANNED] = true;
    return out;
  }

  private emailPrefsFromRaw(raw: unknown): {
    orders: boolean;
    wishlist: boolean;
    security: boolean;
  } {
    const def = { orders: false, wishlist: false, security: false };
    if (!raw || typeof raw !== 'object') return def;
    const e = (raw as StoredNotificationPrefs).email;
    if (!e || typeof e !== 'object') return def;
    return {
      orders: Boolean(e.orders),
      wishlist: Boolean(e.wishlist),
      security: Boolean(e.security),
    };
  }

  private async loadTypeMaps(
    userIds: string[],
  ): Promise<Map<string, Record<NotificationType, boolean>>> {
    const uniq = [...new Set(userIds)];
    const result = new Map<string, Record<NotificationType, boolean>>();
    if (uniq.length === 0) return result;
    const users = await this.prisma.user.findMany({
      where: { id: { in: uniq } },
      select: { id: true, notificationPrefs: true },
    });
    for (const u of users) {
      result.set(u.id, this.mergeTypesFromRaw(u.notificationPrefs));
    }
    for (const id of uniq) {
      if (!result.has(id)) result.set(id, this.mergeTypesFromRaw(null));
    }
    return result;
  }

  private async createManyFiltered(rows: NotifRowInput[]) {
    if (rows.length === 0) return;
    const maps = await this.loadTypeMaps(rows.map((r) => r.userId));
    const filtered = rows.filter((r) => {
      const m = maps.get(r.userId);
      if (!m) return true;
      return m[r.type] !== false;
    });
    if (filtered.length === 0) return;
    await this.prisma.notification.createMany({
      data: filtered as any,
      skipDuplicates: true,
    });
  }

  /** Gửi cho mọi user có game trong wishlist khi giá hiệu dụng giảm (so với trước khi cập nhật). */
  async notifyWishlistPriceDrop(
    gameId: string,
    gameTitle: string,
    slug: string,
    oldPrice: number,
    oldDiscount: number | null,
    newPrice: number,
    newDiscount: number | null,
  ) {
    const oldEff = computeEffectivePrice(oldPrice, oldDiscount);
    const newEff = computeEffectivePrice(newPrice, newDiscount);
    if (newEff >= oldEff) return;

    const rows = await this.prisma.wishlist.findMany({
      where: { gameId },
      select: { userId: true },
    });
    if (rows.length === 0) return;

    const title = `${gameTitle} đang giảm giá`;
    const body = `Giá hiện tại thấp hơn trước. Xem chi tiết trên cửa hàng.`;

    await this.createManyFiltered(
      rows.map((r) => ({
        userId: r.userId,
        type: NotificationType.WISHLIST_SALE,
        title,
        body,
        gameId,
        metadata: { slug, oldEffective: oldEff, newEffective: newEff },
        dedupeKey: makeDedupeKey({
          userId: r.userId,
          type: NotificationType.WISHLIST_SALE,
          entity: `game:${gameId}:price-drop`,
        }) as any,
      })),
    );

    if (this.email.isConfigured()) {
      const users = await this.prisma.user.findMany({
        where: { id: { in: rows.map((x) => x.userId) } },
        select: { id: true, email: true, notificationPrefs: true },
      });
      for (const u of users) {
        const ep = this.emailPrefsFromRaw(u.notificationPrefs);
        if (!ep.wishlist) continue;
        await this.email.sendText({
          to: u.email,
          subject: `[Game Seller] ${title}`,
          text: `${body}${slug ? `\nSlug cửa hàng: ${slug}` : ''}`,
        });
      }
    }
  }

  async notifyUserBanned(userId: string) {
    await this.createManyFiltered([
      {
        userId,
        type: NotificationType.ACCOUNT_BANNED,
        title: 'Tài khoản bị khoá',
        body: 'Tài khoản của bạn đã bị khoá. Bạn không thể mua hàng cho đến khi được mở lại.',
        dedupeKey: makeDedupeKey({
          userId,
          type: NotificationType.ACCOUNT_BANNED,
          entity: `account:banned`,
        }) as any,
      },
    ]);

    if (this.email.isConfigured()) {
      const u = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { email: true, notificationPrefs: true },
      });
      if (
        u &&
        this.emailPrefsFromRaw(u.notificationPrefs).security
      ) {
        await this.email.sendText({
          to: u.email,
          subject: '[Game Seller] Tài khoản bị khoá',
          text:
            'Tài khoản của bạn đã bị khoá. Bạn không thể mua hàng cho đến khi được mở lại.',
        });
      }
    }
  }

  async notifyOrderPaid(userId: string, orderId: string) {
    await this.createManyFiltered([
      {
        userId,
        type: NotificationType.ORDER_PAID,
        title: 'Thanh toán thành công — key đã sẵn sàng',
        body: 'Đơn đã được xác nhận. Mở chi tiết đơn để sao chép key game (mục Key đã nhận).',
        metadata: {
          orderId,
          deepLink: `/orders/${orderId}`,
        },
        dedupeKey: makeDedupeKey({
          userId,
          type: NotificationType.ORDER_PAID,
          entity: `order:${orderId}`,
        }) as any,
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

  async notifyOrderFailed(userId: string, orderId: string) {
    await this.createManyFiltered([
      {
        userId,
        type: NotificationType.ORDER_FAILED,
        title: 'Thanh toán chưa hoàn tất',
        body: 'Đơn không thành công (hết key hoặc lỗi thanh toán). Vào giỏ hàng và thử lại.',
        metadata: {
          orderId,
          deepLink: `/orders/${orderId}`,
        },
        dedupeKey: makeDedupeKey({
          userId,
          type: NotificationType.ORDER_FAILED,
          entity: `order:${orderId}`,
        }) as any,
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

  async notifyReviewHidden(
    userId: string,
    gameTitle: string,
    slug: string,
  ) {
    await this.createManyFiltered([
      {
        userId,
        type: NotificationType.REVIEW_HIDDEN,
        title: 'Đánh giá đã bị ẩn',
        body: `Đánh giá của bạn cho «${gameTitle}» không còn hiển thị công khai.`,
        metadata: { slug },
        dedupeKey: makeDedupeKey({
          userId,
          type: NotificationType.REVIEW_HIDDEN,
          entity: `review:${slug}:hidden`,
        }) as any,
      },
    ]);
  }

  async notifyReviewVisible(
    userId: string,
    gameTitle: string,
    slug: string,
  ) {
    await this.createManyFiltered([
      {
        userId,
        type: NotificationType.REVIEW_VISIBLE,
        title: 'Đánh giá được hiển thị lại',
        body: `Đánh giá của bạn cho «${gameTitle}» đã được hiển thị trên cửa hàng.`,
        metadata: { slug },
        dedupeKey: makeDedupeKey({
          userId,
          type: NotificationType.REVIEW_VISIBLE,
          entity: `review:${slug}:visible`,
        }) as any,
      },
    ]);
  }

  async notifyWishlistOutOfStock(
    gameId: string,
    gameTitle: string,
    slug: string,
  ) {
    const rows = await this.prisma.wishlist.findMany({
      where: { gameId },
      select: { userId: true },
    });
    if (rows.length === 0) return;
    await this.createManyFiltered(
      rows.map((r) => ({
        userId: r.userId,
        type: NotificationType.WISHLIST_OUT_OF_STOCK,
        title: `${gameTitle} tạm hết hàng`,
        body: 'Game trong danh sách yêu thích của bạn hiện không còn key.',
        gameId,
        metadata: { slug },
        dedupeKey: makeDedupeKey({
          userId: r.userId,
          type: NotificationType.WISHLIST_OUT_OF_STOCK,
          entity: `game:${gameId}:oos`,
        }) as any,
      })),
    );
  }

  async notifyWishlistBackInStock(
    gameId: string,
    gameTitle: string,
    slug: string,
  ) {
    const rows = await this.prisma.wishlist.findMany({
      where: { gameId },
      select: { userId: true },
    });
    if (rows.length === 0) return;
    await this.createManyFiltered(
      rows.map((r) => ({
        userId: r.userId,
        type: NotificationType.WISHLIST_BACK_IN_STOCK,
        title: `${gameTitle} đã có hàng lại`,
        body: 'Game trong wishlist của bạn đã có thể mua.',
        gameId,
        metadata: { slug },
        dedupeKey: makeDedupeKey({
          userId: r.userId,
          type: NotificationType.WISHLIST_BACK_IN_STOCK,
          entity: `game:${gameId}:back`,
        }) as any,
      })),
    );
  }

  /** Gửi cho user từng dùng mã (đơn PAID) khi mã còn hiệu lực ≤ 7 ngày. */
  async notifyCouponExpiringSoon(code: string, expireAt: Date) {
    const now = Date.now();
    const exp = expireAt.getTime();
    const week = 7 * 24 * 60 * 60 * 1000;
    if (exp <= now || exp > now + week) return;

    const rows = await this.prisma.order.findMany({
      where: { couponCode: code, status: 'PAID' },
      distinct: ['userId'],
      select: { userId: true },
    });
    if (rows.length === 0) return;

    const expireStr = expireAt.toLocaleString('vi-VN');
    await this.createManyFiltered(
      rows.map((r) => ({
        userId: r.userId,
        type: NotificationType.COUPON_EXPIRING_SOON,
        title: `Mã ${code} sắp hết hạn`,
        body: `Mã giảm giá hết hạn vào ${expireStr}. Hãy dùng kịp thời.`,
        metadata: { code },
        dedupeKey: makeDedupeKey({
          userId: r.userId,
          type: NotificationType.COUPON_EXPIRING_SOON,
          entity: `coupon:${code}`,
        }) as any,
      })),
    );
  }

  /** Thông báo hệ thống từ admin — gửi tới mọi user ACTIVE (theo tuỳ chọn từng loại). */
  async broadcastSystem(params: {
    title: string;
    body: string;
    broadcastId: string;
  }) {
    const users = await this.prisma.user.findMany({
      where: { status: 'ACTIVE' },
      select: { id: true },
    });
    const rows: NotifRowInput[] = users.map((u) => ({
      userId: u.id,
      type: NotificationType.SYSTEM_BROADCAST,
      title: params.title.trim(),
      body: params.body.trim(),
      metadata: { broadcastId: params.broadcastId },
      dedupeKey: makeDedupeKey({
        userId: u.id,
        type: NotificationType.SYSTEM_BROADCAST,
        entity: `broadcast:${params.broadcastId}`,
      }) as any,
    }));
    await this.createManyFiltered(rows);
    return { sent: rows.length };
  }

  async getPrefsForUser(userId: string) {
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

  async updatePrefsForUser(
    userId: string,
    body: { types?: Record<string, boolean>; email?: StoredNotificationPrefs['email'] },
  ) {
    const current = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { notificationPrefs: true },
    });
    const prev = (current?.notificationPrefs ?? {}) as StoredNotificationPrefs;
    const next: StoredNotificationPrefs = { ...prev };
    if (body.types) {
      next.types = { ...prev.types, ...body.types };
    }
    if (body.email) {
      next.email = { ...prev.email, ...body.email };
    }
    next.types = next.types ?? {};
    next.types[NotificationType.ACCOUNT_BANNED] = true;
    await this.prisma.user.update({
      where: { id: userId },
      data: { notificationPrefs: next as object },
    });
    return this.getPrefsForUser(userId);
  }

  async listForUser(params: { userId: string; take?: number; cursor?: string | null }) {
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

  async markRead(userId: string, notificationId: string) {
    const result = await this.prisma.notification.updateMany({
      where: { id: notificationId, userId },
      data: { readAt: new Date() },
    });
    return result.count > 0;
  }

  async markAllRead(userId: string) {
    await this.prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });
  }
}
