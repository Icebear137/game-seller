"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AdminModule = void 0;
const common_1 = require("@nestjs/common");
const game_stock_module_1 = require("../game-stock/game-stock.module");
const notifications_module_1 = require("../notifications/notifications.module");
const admin_cloudinary_controller_1 = require("./cloudinary/admin-cloudinary.controller");
const admin_categories_controller_1 = require("./categories/admin-categories.controller");
const admin_coupons_controller_1 = require("./coupons/admin-coupons.controller");
const admin_games_controller_1 = require("./games/admin-games.controller");
const admin_keys_controller_1 = require("./keys/admin-keys.controller");
const admin_orders_controller_1 = require("./orders/admin-orders.controller");
const admin_promote_controller_1 = require("./promote/admin-promote.controller");
const admin_reviews_controller_1 = require("./reviews/admin-reviews.controller");
const admin_stats_controller_1 = require("./stats/admin-stats.controller");
const admin_users_controller_1 = require("./users/admin-users.controller");
const admin_notifications_controller_1 = require("./notifications/admin-notifications.controller");
const admin_inventory_controller_1 = require("./inventory/admin-inventory.controller");
let AdminModule = class AdminModule {
};
exports.AdminModule = AdminModule;
exports.AdminModule = AdminModule = __decorate([
    (0, common_1.Module)({
        imports: [notifications_module_1.NotificationsModule, game_stock_module_1.GameStockModule],
        controllers: [
            admin_games_controller_1.AdminGamesController,
            admin_notifications_controller_1.AdminNotificationsController,
            admin_inventory_controller_1.AdminInventoryController,
            admin_categories_controller_1.AdminCategoriesController,
            admin_keys_controller_1.AdminKeysController,
            admin_orders_controller_1.AdminOrdersController,
            admin_users_controller_1.AdminUsersController,
            admin_cloudinary_controller_1.AdminCloudinaryController,
            admin_coupons_controller_1.AdminCouponsController,
            admin_promote_controller_1.AdminPromoteController,
            admin_reviews_controller_1.AdminReviewsController,
            admin_stats_controller_1.AdminStatsController,
        ],
    })
], AdminModule);
//# sourceMappingURL=admin.module.js.map