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
exports.GameStockService = void 0;
const common_1 = require("@nestjs/common");
const notifications_service_1 = require("../notifications/notifications.service");
const prisma_service_1 = require("../prisma/prisma.service");
let GameStockService = class GameStockService {
    prisma;
    notifications;
    constructor(prisma, notifications) {
        this.prisma = prisma;
        this.notifications = notifications;
    }
    db(tx) {
        return (tx ?? this.prisma);
    }
    async finalizeStockAfterKeyChange(gameId, previousAvailableCount, tx) {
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
        if (!game)
            return;
        if (previousAvailableCount > 0 && next === 0) {
            await this.notifications.notifyWishlistOutOfStock(gameId, game.title, game.slug);
        }
        if (previousAvailableCount === 0 && next > 0) {
            await this.notifications.notifyWishlistBackInStock(gameId, game.title, game.slug);
        }
    }
};
exports.GameStockService = GameStockService;
exports.GameStockService = GameStockService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        notifications_service_1.NotificationsService])
], GameStockService);
//# sourceMappingURL=game-stock.service.js.map