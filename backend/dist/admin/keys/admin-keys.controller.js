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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AdminKeysController = void 0;
const common_1 = require("@nestjs/common");
const game_stock_service_1 = require("../../game-stock/game-stock.service");
const prisma_service_1 = require("../../prisma/prisma.service");
const admin_token_guard_1 = require("../utils/admin-token.guard");
function parseKeys(text) {
    const raw = text
        .split(/\r?\n/g)
        .map((s) => s.trim())
        .filter(Boolean);
    const seen = new Set();
    const keys = [];
    const duplicatesInInput = [];
    for (const k of raw) {
        if (seen.has(k))
            duplicatesInInput.push(k);
        else {
            seen.add(k);
            keys.push(k);
        }
    }
    return { keys, duplicatesInInput };
}
let AdminKeysController = class AdminKeysController {
    prisma;
    gameStock;
    constructor(prisma, gameStock) {
        this.prisma = prisma;
        this.gameStock = gameStock;
    }
    async summary() {
        const [games, grouped] = await Promise.all([
            this.prisma.game.findMany({
                select: { id: true, title: true, slug: true, status: true },
                orderBy: { createdAt: 'desc' },
            }),
            this.prisma.gameKey.groupBy({
                by: ['gameId', 'status'],
                _count: { _all: true },
            }),
        ]);
        const counts = new Map();
        for (const g of games)
            counts.set(g.id, { available: 0, sold: 0, total: 0 });
        for (const row of grouped) {
            const c = counts.get(row.gameId) ?? { available: 0, sold: 0, total: 0 };
            const n = row._count._all;
            if (row.status === 'AVAILABLE')
                c.available += n;
            if (row.status === 'SOLD')
                c.sold += n;
            c.total += n;
            counts.set(row.gameId, c);
        }
        return {
            games: games.map((g) => ({
                ...g,
                counts: counts.get(g.id) ?? { available: 0, sold: 0, total: 0 },
            })),
        };
    }
    async list(gameId, q, status, sort, take, skip) {
        const id = gameId?.trim();
        if (!id)
            return { message: 'Thiếu gameId.' };
        const takeN = Math.min(200, Math.max(1, Math.floor(Number(take ?? 20))));
        const skipN = Math.max(0, Math.floor(Number(skip ?? 0)));
        const query = q?.trim();
        const where = { gameId: id };
        if (status && (status === 'AVAILABLE' || status === 'SOLD'))
            where.status = status;
        if (query) {
            where.OR = [
                { key: { contains: query, mode: 'insensitive' } },
                { orderId: { contains: query, mode: 'insensitive' } },
            ];
        }
        const orderBy = sort === 'createdAtAsc'
            ? { createdAt: 'asc' }
            : { createdAt: 'desc' };
        const [total, items] = await Promise.all([
            this.prisma.gameKey.count({ where }),
            this.prisma.gameKey.findMany({
                where,
                orderBy,
                take: takeN,
                skip: skipN,
                select: {
                    id: true,
                    key: true,
                    status: true,
                    orderId: true,
                    createdAt: true,
                },
            }),
        ]);
        return { items, page: { take: takeN, skip: skipN, total } };
    }
    async import(body) {
        const gameId = body?.gameId?.trim();
        const keysText = body?.keysText ?? '';
        if (!gameId)
            return { message: 'Thiếu gameId.' };
        const game = await this.prisma.game.findUnique({
            where: { id: gameId },
            select: { id: true, title: true },
        });
        if (!game)
            return { message: 'Game không tồn tại.' };
        const { keys, duplicatesInInput } = parseKeys(keysText);
        if (keys.length === 0)
            return { message: 'Chưa có key nào.' };
        const existed = await this.prisma.gameKey.findMany({
            where: { key: { in: keys } },
            select: { key: true },
        });
        const existedSet = new Set(existed.map((e) => e.key));
        const toInsert = keys.filter((k) => !existedSet.has(k));
        const previousAvailable = await this.prisma.gameKey.count({
            where: { gameId, status: 'AVAILABLE' },
        });
        const created = await this.prisma.gameKey.createMany({
            data: toInsert.map((k) => ({ gameId, key: k, status: 'AVAILABLE' })),
            skipDuplicates: true,
        });
        await this.gameStock.finalizeStockAfterKeyChange(gameId, previousAvailable);
        return {
            game: { id: game.id, title: game.title },
            stats: {
                parsed: keys.length,
                inserted: created.count,
                existedInDb: existed.length,
                duplicatesInInput: duplicatesInInput.length,
            },
            sample: {
                duplicatesInInput: duplicatesInInput.slice(0, 10),
                existedInDb: existed.slice(0, 10).map((e) => e.key),
            },
        };
    }
};
exports.AdminKeysController = AdminKeysController;
__decorate([
    (0, common_1.Get)('summary'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], AdminKeysController.prototype, "summary", null);
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Query)('gameId')),
    __param(1, (0, common_1.Query)('q')),
    __param(2, (0, common_1.Query)('status')),
    __param(3, (0, common_1.Query)('sort')),
    __param(4, (0, common_1.Query)('take')),
    __param(5, (0, common_1.Query)('skip')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, String, String, String]),
    __metadata("design:returntype", Promise)
], AdminKeysController.prototype, "list", null);
__decorate([
    (0, common_1.Post)('import'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AdminKeysController.prototype, "import", null);
exports.AdminKeysController = AdminKeysController = __decorate([
    (0, common_1.UseGuards)(admin_token_guard_1.AdminTokenGuard),
    (0, common_1.Controller)('admin/keys'),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        game_stock_service_1.GameStockService])
], AdminKeysController);
//# sourceMappingURL=admin-keys.controller.js.map