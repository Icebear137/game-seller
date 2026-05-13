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
exports.MeSessionsController = void 0;
const common_1 = require("@nestjs/common");
const nextauth_jwt_guard_1 = require("../auth/nextauth-jwt.guard");
const prisma_service_1 = require("../prisma/prisma.service");
let MeSessionsController = class MeSessionsController {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async list(req) {
        const userId = req.user?.sub;
        if (!userId) {
            return { sessions: [] };
        }
        const sessions = await this.prisma.session.findMany({
            where: { userId },
            orderBy: { expires: 'desc' },
            select: { id: true, expires: true },
        });
        return { sessions };
    }
    async remove(req, id) {
        const userId = req.user?.sub;
        if (!userId) {
            throw new common_1.UnauthorizedException();
        }
        const result = await this.prisma.session.deleteMany({
            where: { id, userId },
        });
        if (result.count === 0) {
            throw new common_1.NotFoundException('Không tìm thấy phiên.');
        }
        return { ok: true };
    }
};
exports.MeSessionsController = MeSessionsController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], MeSessionsController.prototype, "list", null);
__decorate([
    (0, common_1.Delete)(':id'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], MeSessionsController.prototype, "remove", null);
exports.MeSessionsController = MeSessionsController = __decorate([
    (0, common_1.UseGuards)(nextauth_jwt_guard_1.NextAuthJwtGuard),
    (0, common_1.Controller)('me/sessions'),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], MeSessionsController);
//# sourceMappingURL=me-sessions.controller.js.map