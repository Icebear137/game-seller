import { Module } from '@nestjs/common';

import { GameStockModule } from '../game-stock/game-stock.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { AdminCloudinaryController } from './cloudinary/admin-cloudinary.controller';
import { AdminCategoriesController } from './categories/admin-categories.controller';
import { AdminCouponsController } from './coupons/admin-coupons.controller';
import { AdminGamesController } from './games/admin-games.controller';
import { AdminKeysController } from './keys/admin-keys.controller';
import { AdminOrdersController } from './orders/admin-orders.controller';
import { AdminPromoteController } from './promote/admin-promote.controller';
import { AdminReviewsController } from './reviews/admin-reviews.controller';
import { AdminStatsController } from './stats/admin-stats.controller';
import { AdminUsersController } from './users/admin-users.controller';
import { AdminNotificationsController } from './notifications/admin-notifications.controller';
import { AdminInventoryController } from './inventory/admin-inventory.controller';

@Module({
  imports: [NotificationsModule, GameStockModule],
  controllers: [
    AdminGamesController,
    AdminNotificationsController,
    AdminInventoryController,
    AdminCategoriesController,
    AdminKeysController,
    AdminOrdersController,
    AdminUsersController,
    AdminCloudinaryController,
    AdminCouponsController,
    AdminPromoteController,
    AdminReviewsController,
    AdminStatsController,
  ],
})
export class AdminModule {}
