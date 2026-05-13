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
exports.AdminPromoteController = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const prisma_service_1 = require("../../prisma/prisma.service");
const admin_token_guard_1 = require("../utils/admin-token.guard");
let AdminPromoteController = class AdminPromoteController {
    prisma;
    config;
    constructor(prisma, config) {
        this.prisma = prisma;
        this.config = config;
    }
    async promote(body) {
        const expected = this.config.get('ADMIN_PROMOTE_TOKEN');
        if (!expected)
            return { message: 'ADMIN_PROMOTE_TOKEN chưa được cấu hình.' };
        const token = body?.token;
        if (!token || token !== expected)
            return { message: 'Unauthorized' };
        const email = body?.email?.toLowerCase()?.trim();
        if (!email)
            return { message: 'Thiếu email' };
        const user = await this.prisma.user.update({
            where: { email },
            data: { role: 'ADMIN' },
            select: { id: true, email: true, role: true },
        });
        return { user };
    }
};
exports.AdminPromoteController = AdminPromoteController;
__decorate([
    (0, common_1.Post)('promote'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AdminPromoteController.prototype, "promote", null);
exports.AdminPromoteController = AdminPromoteController = __decorate([
    (0, common_1.UseGuards)(admin_token_guard_1.AdminTokenGuard),
    (0, common_1.Controller)('admin'),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        config_1.ConfigService])
], AdminPromoteController);
//# sourceMappingURL=admin-promote.controller.js.map