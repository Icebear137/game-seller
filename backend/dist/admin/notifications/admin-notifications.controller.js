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
exports.AdminNotificationsController = void 0;
const common_1 = require("@nestjs/common");
const crypto_1 = require("crypto");
const notifications_service_1 = require("../../notifications/notifications.service");
const admin_token_guard_1 = require("../utils/admin-token.guard");
let AdminNotificationsController = class AdminNotificationsController {
    notifications;
    constructor(notifications) {
        this.notifications = notifications;
    }
    async broadcast(body) {
        const title = body?.title?.trim();
        const text = body?.body?.trim();
        if (!title)
            return { message: 'Thiếu title.' };
        if (!text)
            return { message: 'Thiếu nội dung (body).' };
        const broadcastId = (0, crypto_1.randomUUID)();
        const result = await this.notifications.broadcastSystem({
            title,
            body: text,
            broadcastId,
        });
        return { ok: true, broadcastId, ...result };
    }
};
exports.AdminNotificationsController = AdminNotificationsController;
__decorate([
    (0, common_1.Post)('broadcast'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AdminNotificationsController.prototype, "broadcast", null);
exports.AdminNotificationsController = AdminNotificationsController = __decorate([
    (0, common_1.UseGuards)(admin_token_guard_1.AdminTokenGuard),
    (0, common_1.Controller)('admin/notifications'),
    __metadata("design:paramtypes", [notifications_service_1.NotificationsService])
], AdminNotificationsController);
//# sourceMappingURL=admin-notifications.controller.js.map