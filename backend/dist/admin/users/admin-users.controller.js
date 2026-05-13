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
exports.AdminUsersController = void 0;
const common_1 = require("@nestjs/common");
const notifications_service_1 = require("../../notifications/notifications.service");
const prisma_service_1 = require("../../prisma/prisma.service");
const admin_token_guard_1 = require("../utils/admin-token.guard");
let AdminUsersController = class AdminUsersController {
    prisma;
    notifications;
    constructor(prisma, notifications) {
        this.prisma = prisma;
        this.notifications = notifications;
    }
    async list(q, role, status, takeRaw, skipRaw) {
        const take = Math.min(Math.max(Number(takeRaw ?? 30) || 30, 1), 100);
        const skip = Math.max(Number(skipRaw ?? 0) || 0, 0);
        const query = q?.trim();
        const where = {};
        if (role && ['USER', 'ADMIN'].includes(role))
            where.role = role;
        if (status && ['ACTIVE', 'BANNED'].includes(status))
            where.status = status;
        if (query) {
            where.OR = [
                { email: { contains: query, mode: 'insensitive' } },
                { name: { contains: query, mode: 'insensitive' } },
                { id: { contains: query, mode: 'insensitive' } },
            ];
        }
        const [items, total] = await Promise.all([
            this.prisma.user.findMany({
                where,
                orderBy: { createdAt: 'desc' },
                take,
                skip,
                select: {
                    id: true,
                    email: true,
                    name: true,
                    image: true,
                    role: true,
                    status: true,
                    createdAt: true,
                    updatedAt: true,
                    _count: { select: { orders: true } },
                },
            }),
            this.prisma.user.count({ where }),
        ]);
        return { items, page: { take, skip, total } };
    }
    async update(id, body) {
        const role = body?.role;
        const status = body?.status;
        if (role && !['USER', 'ADMIN'].includes(role)) {
            return { message: 'role không hợp lệ' };
        }
        if (status && !['ACTIVE', 'BANNED'].includes(status)) {
            return { message: 'status không hợp lệ' };
        }
        const before = await this.prisma.user.findUnique({
            where: { id },
            select: { status: true },
        });
        if (!before) {
            return { message: 'Không tìm thấy user.' };
        }
        const user = await this.prisma.user.update({
            where: { id },
            data: {
                ...(role ? { role } : {}),
                ...(status ? { status } : {}),
            },
            select: {
                id: true,
                email: true,
                name: true,
                image: true,
                role: true,
                status: true,
                createdAt: true,
                updatedAt: true,
            },
        });
        if (status === 'BANNED' && before.status !== 'BANNED') {
            await this.notifications.notifyUserBanned(id);
        }
        return { user };
    }
};
exports.AdminUsersController = AdminUsersController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Query)('q')),
    __param(1, (0, common_1.Query)('role')),
    __param(2, (0, common_1.Query)('status')),
    __param(3, (0, common_1.Query)('take')),
    __param(4, (0, common_1.Query)('skip')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, String, String]),
    __metadata("design:returntype", Promise)
], AdminUsersController.prototype, "list", null);
__decorate([
    (0, common_1.Patch)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], AdminUsersController.prototype, "update", null);
exports.AdminUsersController = AdminUsersController = __decorate([
    (0, common_1.UseGuards)(admin_token_guard_1.AdminTokenGuard),
    (0, common_1.Controller)('admin/users'),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        notifications_service_1.NotificationsService])
], AdminUsersController);
//# sourceMappingURL=admin-users.controller.js.map