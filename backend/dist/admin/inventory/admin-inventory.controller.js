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
exports.AdminInventoryController = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../../prisma/prisma.service");
const admin_token_guard_1 = require("../utils/admin-token.guard");
let AdminInventoryController = class AdminInventoryController {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async low(thresholdRaw, takeRaw) {
        const threshold = Math.min(500, Math.max(0, Math.floor(Number(thresholdRaw ?? 5) || 5)));
        const take = Math.min(200, Math.max(1, Math.floor(Number(takeRaw ?? 80) || 80)));
        const rows = await this.prisma.$queryRaw(client_1.Prisma.sql `
      SELECT
        g."id" as id,
        g."slug" as slug,
        g."title" as title,
        g."status" as status,
        g."stock" as stock,
        COALESCE(a."cnt", 0)::int as available,
        COALESCE(s."cnt", 0)::int as sold,
        (COALESCE(a."cnt", 0) + COALESCE(s."cnt", 0))::int as "totalKeys",
        g."updatedAt" as "updatedAt"
      FROM "Game" g
      LEFT JOIN (
        SELECT "gameId", COUNT(*)::int as cnt
        FROM "GameKey"
        WHERE "status" = 'AVAILABLE'
        GROUP BY 1
      ) a ON a."gameId" = g."id"
      LEFT JOIN (
        SELECT "gameId", COUNT(*)::int as cnt
        FROM "GameKey"
        WHERE "status" = 'SOLD'
        GROUP BY 1
      ) s ON s."gameId" = g."id"
      WHERE COALESCE(a."cnt", 0) <= ${threshold}
      ORDER BY COALESCE(a."cnt", 0) ASC, g."updatedAt" DESC
      LIMIT ${take}
    `);
        return {
            threshold,
            take,
            items: rows.map((r) => ({
                id: r.id,
                slug: r.slug,
                title: r.title,
                status: r.status,
                stock: r.stock,
                available: Number(r.available ?? 0),
                sold: Number(r.sold ?? 0),
                totalKeys: Number(r.totalKeys ?? 0),
                updatedAt: r.updatedAt.toISOString(),
            })),
        };
    }
};
exports.AdminInventoryController = AdminInventoryController;
__decorate([
    (0, common_1.Get)('low'),
    __param(0, (0, common_1.Query)('threshold')),
    __param(1, (0, common_1.Query)('take')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], AdminInventoryController.prototype, "low", null);
exports.AdminInventoryController = AdminInventoryController = __decorate([
    (0, common_1.UseGuards)(admin_token_guard_1.AdminTokenGuard),
    (0, common_1.Controller)('admin/inventory'),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], AdminInventoryController);
//# sourceMappingURL=admin-inventory.controller.js.map