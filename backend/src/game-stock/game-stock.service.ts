import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class GameStockService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  private db(tx?: Prisma.TransactionClient): PrismaService {
    return (tx ?? this.prisma) as unknown as PrismaService;
  }

  /**
   * Đặt `Game.stock` = số key AVAILABLE và gửi thông báo wishlist khi tồn kho
   * chuyển qua 0 / từ 0 có hàng (so với số AVAILABLE trước thay đổi).
   */
  async finalizeStockAfterKeyChange(
    gameId: string,
    previousAvailableCount: number,
    tx?: Prisma.TransactionClient,
  ) {
    const client = this.db(tx);
    const next = await client.gameKey.count({
      where: { gameId, status: 'AVAILABLE' },
    });
    await client.game.update({
      where: { id: gameId },
      data: { stock: next },
    });
    const game = await client.game.findUnique({
      where: { id: gameId },
      select: { title: true, slug: true },
    });
    if (!game) return;

    if (previousAvailableCount > 0 && next === 0) {
      await this.notifications.notifyWishlistOutOfStock(
        gameId,
        game.title,
        game.slug,
      );
    }
    if (previousAvailableCount === 0 && next > 0) {
      await this.notifications.notifyWishlistBackInStock(
        gameId,
        game.title,
        game.slug,
      );
    }
  }
}
