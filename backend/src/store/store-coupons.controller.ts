import { Body, Controller, Post } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Controller('store/coupons')
export class StoreCouponsController {
  constructor(private readonly prisma: PrismaService) {}

  @Post('preview')
  async preview(
    @Body() body: { code?: string; subtotal?: number } | undefined,
  ) {
    const code = body?.code?.trim().toUpperCase();
    const subtotal = Math.max(0, Math.round(Number(body?.subtotal ?? 0)));
    if (!code) return { message: 'Thiếu code.' };
    if (!Number.isFinite(subtotal) || subtotal <= 0)
      return { message: 'subtotal không hợp lệ.' };

    const coupon = await this.prisma.coupon.findUnique({ where: { code } });
    if (!coupon) return { message: 'Coupon không tồn tại.' };
    if (coupon.expireAt.getTime() < Date.now())
      return { message: 'Coupon đã hết hạn.' };
    if (coupon.usedCount >= coupon.maxUsage)
      return { message: 'Coupon đã hết lượt dùng.' };

    const discountRaw =
      coupon.discountType === 'PERCENT'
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
}
