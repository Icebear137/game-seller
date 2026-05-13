import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { NotificationsService } from '../../notifications/notifications.service';
import { PrismaService } from '../../prisma/prisma.service';
import { AdminTokenGuard } from '../utils/admin-token.guard';

type DiscountType = 'PERCENT' | 'FIXED';

@UseGuards(AdminTokenGuard)
@Controller('admin/coupons')
export class AdminCouponsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  @Get()
  async list(
    @Query('q') q?: string,
    @Query('take') take?: string,
    @Query('skip') skip?: string,
  ) {
    const query = q?.trim();
    const where: Prisma.CouponWhereInput = query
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

  @Post()
  async create(
    @Body()
    body:
      | {
          code?: string;
          discountType?: DiscountType;
          discountValue?: number;
          maxUsage?: number;
          expireAt?: string;
        }
      | undefined,
  ) {
    const code = body?.code?.trim().toUpperCase();
    const discountType = body?.discountType;
    const discountValue = Number(body?.discountValue);
    const maxUsage = Math.max(1, Math.floor(Number(body?.maxUsage ?? 1)));
    const expireAt = body?.expireAt ? new Date(body.expireAt) : null;

    if (!code) return { message: 'Thiếu code.' };
    if (!discountType || !['PERCENT', 'FIXED'].includes(discountType))
      return { message: 'discountType không hợp lệ.' };
    if (!Number.isFinite(discountValue) || discountValue <= 0)
      return { message: 'discountValue không hợp lệ.' };
    if (discountType === 'PERCENT' && discountValue > 100)
      return { message: 'PERCENT tối đa 100.' };
    if (!expireAt || Number.isNaN(expireAt.getTime()))
      return { message: 'expireAt không hợp lệ.' };

    const existed = await this.prisma.coupon.findUnique({ where: { code } });
    if (existed) return { message: 'Code đã tồn tại.' };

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

  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body()
    body:
      | {
          discountType?: DiscountType;
          discountValue?: number;
          maxUsage?: number;
          expireAt?: string;
        }
      | undefined,
  ) {
    const data: Prisma.CouponUpdateInput = {};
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

    // Validate percent <= 100 if set
    const current = await this.prisma.coupon.findUnique({
      where: { id },
      select: { discountType: true, discountValue: true },
    });
    if (!current) return { message: 'Not found' };
    const nextType =
      (data.discountType as DiscountType | undefined) ?? current.discountType;
    const nextValue =
      (data.discountValue as number | undefined) ?? current.discountValue;
    if (nextType === 'PERCENT' && nextValue > 100)
      return { message: 'PERCENT tối đa 100.' };

    const coupon = await this.prisma.coupon.update({
      where: { id },
      data,
    });
    await this.notifications.notifyCouponExpiringSoon(coupon.code, coupon.expireAt);
    return { coupon };
  }

  @Delete(':id')
  async remove(@Param('id') id: string) {
    await this.prisma.coupon.delete({ where: { id } });
    return { ok: true };
  }
}
