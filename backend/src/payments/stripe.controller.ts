/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-argument */

import Stripe from 'stripe';
import type { Request } from 'express';
import {
  BadRequestException,
  Body,
  Controller,
  Headers,
  HttpCode,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NextAuthJwtGuard } from '../auth/nextauth-jwt.guard';
import { GameStockService } from '../game-stock/game-stock.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';

type SnapshotItem = {
  gameId: string;
  title: string;
  unitPrice: number;
  qty: number;
};

type RawBodyRequest = Request & { body: Buffer };
type AuthenticatedRequest = Request & { user?: { sub?: string } };

function allocateDiscountByShare(
  itemTotals: number[],
  subtotal: number,
  discountAmount: number,
): number[] {
  if (subtotal <= 0 || discountAmount <= 0) return itemTotals.map(() => 0);

  const capped = Math.min(discountAmount, subtotal);
  const discounts = itemTotals.map((t) =>
    Math.max(0, Math.floor((capped * t) / subtotal)),
  );
  let used = discounts.reduce((s, x) => s + x, 0);
  let rem = capped - used;

  // distribute remainder to largest totals first (stable & deterministic)
  const order = itemTotals
    .map((t, i) => ({ t, i }))
    .sort((a, b) => b.t - a.t)
    .map((x) => x.i);
  let idx = 0;
  while (rem > 0 && order.length > 0) {
    const i = order[idx % order.length]!;
    discounts[i] += 1;
    used += 1;
    rem -= 1;
    idx += 1;
  }
  return discounts;
}

/** Gộp các dòng cùng tên + đơn giá để giảm số line_item gửi Stripe (tổng tiền giữ nguyên). */
function mergeStripeCheckoutLineItems(
  lines: Array<{
    quantity: number;
    price_data: {
      currency: string;
      unit_amount: number;
      product_data: { name: string };
    };
  }>,
) {
  const map = new Map<
    string,
    {
      quantity: number;
      price_data: {
        currency: string;
        unit_amount: number;
        product_data: { name: string };
      };
    }
  >();
  for (const line of lines) {
    const name = line.price_data.product_data.name;
    const unit = line.price_data.unit_amount;
    const key = `${name}\0${unit}`;
    const prev = map.get(key);
    if (prev) {
      prev.quantity += line.quantity;
    } else {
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

@Controller('stripe')
export class StripeController {
  private readonly stripe?: any;

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly gameStock: GameStockService,
  ) {
    const key = this.config.get<string>('STRIPE_SECRET_KEY');
    if (key) this.stripe = new Stripe(key);
  }

  @Post('checkout-session')
  @UseGuards(NextAuthJwtGuard)
  async createCheckoutSession(
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      items?: { gameId: string; qty: number }[];
      couponCode?: string;
      successUrl?: string;
      cancelUrl?: string;
    },
  ) {
    const secret = this.config.get<string>('STRIPE_SECRET_KEY');
    if (!secret || !this.stripe) return { message: 'Thiếu STRIPE_SECRET_KEY.' };

    const userId = req.user?.sub;
    if (!userId) return { message: 'Unauthorized.' };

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
    if (!user) return { message: 'User không tồn tại (hãy đăng nhập trước).' };
    if (user.status === 'BANNED') return { message: 'User bị khoá.' };

    // Load games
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

    // Check inventory by AVAILABLE keys (source of truth)
    const availCounts = await this.prisma.gameKey.groupBy({
      by: ['gameId'],
      where: { gameId: { in: gameIds }, status: 'AVAILABLE' },
      _count: { _all: true },
    });
    const availByGameId = new Map(
      availCounts.map((x) => [x.gameId, x._count._all]),
    );

    // Compute subtotal and snapshot
    let subtotal = 0;
    const snapshot: SnapshotItem[] = [];
    for (const it of items) {
      const qty = Math.max(1, Math.floor(Number(it.qty) || 1));
      const g = byId.get(it.gameId);
      if (!g) return { message: `Game không tồn tại: ${it.gameId}` };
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

    // Apply coupon (optional)
    let discountAmount = 0;
    let appliedCode: string | null = null;
    if (couponCode) {
      const coupon = await this.prisma.coupon.findUnique({
        where: { code: couponCode },
      });
      if (!coupon) return { message: 'Coupon không tồn tại.' };
      if (coupon.expireAt.getTime() < Date.now())
        return { message: 'Coupon đã hết hạn.' };
      if (coupon.usedCount >= coupon.maxUsage)
        return { message: 'Coupon đã hết lượt dùng.' };

      const raw =
        coupon.discountType === 'PERCENT'
          ? Math.round((subtotal * coupon.discountValue) / 100)
          : Math.round(coupon.discountValue);
      discountAmount = Math.min(subtotal, Math.max(0, raw));
      if (discountAmount <= 0) {
        return { message: 'Coupon không áp dụng được cho đơn hàng này (giảm giá = 0).' };
      }
      appliedCode = coupon.code;
    }

    const totalPrice = Math.max(0, subtotal - discountAmount);

    if (totalPrice <= 0) return { message: 'Tổng thanh toán không hợp lệ (<= 0).' };

    // Create pending order first
    const order = await this.prisma.order.create({
      data: {
        userId: user.id,
        status: 'PENDING',
        paymentMethod: 'STRIPE',
        subtotal,
        discountAmount,
        couponCode: appliedCode,
        totalPrice: totalPrice,
        itemsSnapshot: snapshot as any,
      },
      select: { id: true },
    });

    // Stripe: show each item. Coupon is applied by distributing discount across items
    // so Stripe total matches our computed total (no negative line item).
    const itemTotals = snapshot.map((it) => Math.round(it.unitPrice) * it.qty);
    const discounts = allocateDiscountByShare(itemTotals, subtotal, discountAmount);

    const lineItems: any[] = [];
    for (let i = 0; i < snapshot.length; i++) {
      const it = snapshot[i]!;
      const total = itemTotals[i] ?? 0;
      const off = discounts[i] ?? 0;
      const after = Math.max(0, total - off);

      const qty = Math.max(1, Math.floor(Number(it.qty) || 1));
      const base = Math.floor(after / qty);
      let rem = after - base * qty;
      for (let k = 0; k < qty; k++) {
        const unit = base + (rem > 0 ? 1 : 0);
        if (rem > 0) rem -= 1;

        // Stripe (VND) requires positive amount
        if (unit <= 0) continue;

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

    let session: any;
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
    } catch {
      await this.prisma.order.update({
        where: { id: order.id },
        data: { status: 'FAILED' },
      });
      throw new BadRequestException('Không tạo được Stripe session. Vui lòng thử lại.');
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

  @Post('webhook')
  @HttpCode(200)
  async webhook(
    @Req() req: RawBodyRequest,
    @Headers('stripe-signature') signature?: string,
  ) {
    const secret = this.config.get<string>('STRIPE_WEBHOOK_SECRET');
    const apiKey = this.config.get<string>('STRIPE_SECRET_KEY');
    if (!apiKey) throw new BadRequestException('Thiếu STRIPE_SECRET_KEY.');
    if (!secret) throw new BadRequestException('Thiếu STRIPE_WEBHOOK_SECRET.');
    if (!signature) throw new BadRequestException('Thiếu stripe-signature.');

    const stripe = new Stripe(apiKey);
    let event: unknown;
    try {
      event = stripe.webhooks.constructEvent(req.body, signature, secret);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Unknown error';
      // Return 400 so Stripe will retry (and so we notice config issues).
      throw new BadRequestException(`Webhook signature invalid: ${msg}`);
    }

    const type =
      typeof (event as { type?: unknown }).type === 'string'
        ? (event as { type: string }).type
        : null;

    if (type === 'checkout.session.completed') {
      const dataObj = (event as { data?: { object?: unknown } })?.data?.object;
      const session = dataObj as any;

      const orderId =
        session?.metadata && typeof session.metadata.orderId === 'string'
          ? session.metadata.orderId
          : null;
      const userId =
        session?.metadata && typeof session.metadata.userId === 'string'
          ? session.metadata.userId
          : null;
      const sessionId = typeof session?.id === 'string' ? session.id : null;

      if (!orderId || !userId || !sessionId) return { ok: true };

      let payOutcome: 'paid' | 'skipped' = 'skipped';
      let stockPrevByGame: Map<string, number> | null = null;
      try {
        const txnResult = await this.prisma.$transaction(async (tx) => {
          const existing = await tx.order.findUnique({
            where: { id: orderId },
            select: { status: true, itemsSnapshot: true, couponCode: true },
          });
          if (!existing) return { outcome: 'skipped' as const, prevAvailableByGame: null };
          if (existing.status === 'PAID')
            return { outcome: 'skipped' as const, prevAvailableByGame: null };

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
              amount:
                typeof session.amount_total === 'number'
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
            []) as unknown as SnapshotItem[];
          const affectedGameIds = Array.from(
            new Set(snapshot.map((s) => s.gameId)),
          );
          const prevAvailableByGame = new Map<string, number>();
          for (const gid of affectedGameIds) {
            prevAvailableByGame.set(
              gid,
              await tx.gameKey.count({
                where: { gameId: gid, status: 'AVAILABLE' },
              }),
            );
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

          return { outcome: 'paid' as const, prevAvailableByGame };
        });
        payOutcome = txnResult.outcome;
        if (txnResult.outcome === 'paid' && txnResult.prevAvailableByGame) {
          stockPrevByGame = txnResult.prevAvailableByGame;
        }
      } catch {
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
}
