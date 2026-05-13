import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { AdminModule } from './admin/admin.module';
import { StoreController } from './store/store.controller';
import { StoreCouponsController } from './store/store-coupons.controller';
import { StripeController } from './payments/stripe.controller';
import { MeOrdersController } from './me/me-orders.controller';
import { MeWishlistController } from './me/me-wishlist.controller';
import { MeReviewsController } from './me/me-reviews.controller';
import { MeReviewVotesController } from './me/me-review-votes.controller';
import { MeSecurityController } from './me/me-security.controller';
import { MeSessionsController } from './me/me-sessions.controller';
import { MeNotificationPreferencesController } from './me/me-notification-preferences.controller';
import { MeNotificationsController } from './me/me-notifications.controller';
import { NotificationsModule } from './notifications/notifications.module';
import { GameStockModule } from './game-stock/game-stock.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    PrismaModule,
    AdminModule,
    NotificationsModule,
    GameStockModule,
  ],
  controllers: [
    AppController,
    StoreController,
    StoreCouponsController,
    StripeController,
    MeOrdersController,
    MeWishlistController,
    MeReviewsController,
    MeReviewVotesController,
    MeSecurityController,
    MeSessionsController,
    MeNotificationsController,
    MeNotificationPreferencesController,
  ],
  providers: [AppService],
})
export class AppModule {}
