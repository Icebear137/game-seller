"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppModule = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const app_controller_1 = require("./app.controller");
const app_service_1 = require("./app.service");
const prisma_module_1 = require("./prisma/prisma.module");
const admin_module_1 = require("./admin/admin.module");
const store_controller_1 = require("./store/store.controller");
const store_coupons_controller_1 = require("./store/store-coupons.controller");
const stripe_controller_1 = require("./payments/stripe.controller");
const me_orders_controller_1 = require("./me/me-orders.controller");
const me_wishlist_controller_1 = require("./me/me-wishlist.controller");
const me_reviews_controller_1 = require("./me/me-reviews.controller");
const me_review_votes_controller_1 = require("./me/me-review-votes.controller");
const me_security_controller_1 = require("./me/me-security.controller");
const me_sessions_controller_1 = require("./me/me-sessions.controller");
const me_notification_preferences_controller_1 = require("./me/me-notification-preferences.controller");
const me_notifications_controller_1 = require("./me/me-notifications.controller");
const notifications_module_1 = require("./notifications/notifications.module");
const game_stock_module_1 = require("./game-stock/game-stock.module");
let AppModule = class AppModule {
};
exports.AppModule = AppModule;
exports.AppModule = AppModule = __decorate([
    (0, common_1.Module)({
        imports: [
            config_1.ConfigModule.forRoot({
                isGlobal: true,
            }),
            prisma_module_1.PrismaModule,
            admin_module_1.AdminModule,
            notifications_module_1.NotificationsModule,
            game_stock_module_1.GameStockModule,
        ],
        controllers: [
            app_controller_1.AppController,
            store_controller_1.StoreController,
            store_coupons_controller_1.StoreCouponsController,
            stripe_controller_1.StripeController,
            me_orders_controller_1.MeOrdersController,
            me_wishlist_controller_1.MeWishlistController,
            me_reviews_controller_1.MeReviewsController,
            me_review_votes_controller_1.MeReviewVotesController,
            me_security_controller_1.MeSecurityController,
            me_sessions_controller_1.MeSessionsController,
            me_notifications_controller_1.MeNotificationsController,
            me_notification_preferences_controller_1.MeNotificationPreferencesController,
        ],
        providers: [app_service_1.AppService],
    })
], AppModule);
//# sourceMappingURL=app.module.js.map