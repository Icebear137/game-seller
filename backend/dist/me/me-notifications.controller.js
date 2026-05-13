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
exports.MeNotificationsController = void 0;
const common_1 = require("@nestjs/common");
const nextauth_jwt_guard_1 = require("../auth/nextauth-jwt.guard");
const notifications_service_1 = require("../notifications/notifications.service");
let MeNotificationsController = class MeNotificationsController {
    notifications;
    constructor(notifications) {
        this.notifications = notifications;
    }
    async list(req, takeRaw, cursor) {
        const userId = req.user?.sub;
        if (!userId)
            throw new common_1.UnauthorizedException();
        const take = Math.min(Math.max(Number(takeRaw ?? 40) || 40, 1), 100);
        return this.notifications.listForUser({
            userId,
            take,
            cursor: cursor?.trim() ? cursor.trim() : null,
        });
    }
    async markAll(req) {
        const userId = req.user?.sub;
        if (!userId)
            throw new common_1.UnauthorizedException();
        await this.notifications.markAllRead(userId);
        return { ok: true };
    }
    async markOne(req, id) {
        const userId = req.user?.sub;
        if (!userId)
            throw new common_1.UnauthorizedException();
        const ok = await this.notifications.markRead(userId, id);
        if (!ok)
            return { message: 'Không tìm thấy thông báo.' };
        return { ok: true };
    }
};
exports.MeNotificationsController = MeNotificationsController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)('take')),
    __param(2, (0, common_1.Query)('cursor')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String]),
    __metadata("design:returntype", Promise)
], MeNotificationsController.prototype, "list", null);
__decorate([
    (0, common_1.Patch)('read-all'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], MeNotificationsController.prototype, "markAll", null);
__decorate([
    (0, common_1.Patch)(':id/read'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], MeNotificationsController.prototype, "markOne", null);
exports.MeNotificationsController = MeNotificationsController = __decorate([
    (0, common_1.UseGuards)(nextauth_jwt_guard_1.NextAuthJwtGuard),
    (0, common_1.Controller)('me/notifications'),
    __metadata("design:paramtypes", [notifications_service_1.NotificationsService])
], MeNotificationsController);
//# sourceMappingURL=me-notifications.controller.js.map