"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.MeSecurityController = void 0;
const common_1 = require("@nestjs/common");
const bcrypt = __importStar(require("bcryptjs"));
const nextauth_jwt_guard_1 = require("../auth/nextauth-jwt.guard");
const prisma_service_1 = require("../prisma/prisma.service");
let MeSecurityController = class MeSecurityController {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async summary(req) {
        const userId = req.user?.sub;
        if (!userId) {
            throw new common_1.UnauthorizedException();
        }
        const [user, accounts] = await Promise.all([
            this.prisma.user.findUnique({
                where: { id: userId },
                select: { email: true, password: true },
            }),
            this.prisma.account.findMany({
                where: { userId },
                select: { provider: true },
            }),
        ]);
        const providers = [...new Set(accounts.map((a) => a.provider))];
        return {
            email: user?.email ?? null,
            hasPassword: Boolean(user?.password),
            providers,
        };
    }
    async changePassword(req, body) {
        const userId = req.user?.sub;
        if (!userId) {
            throw new common_1.UnauthorizedException();
        }
        const newPassword = body?.newPassword?.trim() ?? '';
        if (newPassword.length < 6) {
            throw new common_1.BadRequestException('Mật khẩu mới cần ít nhất 6 ký tự.');
        }
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            select: { password: true },
        });
        if (!user) {
            throw new common_1.BadRequestException('Không tìm thấy tài khoản.');
        }
        if (user.password) {
            const current = body?.currentPassword ?? '';
            const ok = await bcrypt.compare(current, user.password);
            if (!ok) {
                throw new common_1.BadRequestException('Mật khẩu hiện tại không đúng.');
            }
        }
        const hash = await bcrypt.hash(newPassword, 10);
        await this.prisma.user.update({
            where: { id: userId },
            data: { password: hash },
        });
        return { ok: true };
    }
};
exports.MeSecurityController = MeSecurityController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], MeSecurityController.prototype, "summary", null);
__decorate([
    (0, common_1.Patch)('password'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], MeSecurityController.prototype, "changePassword", null);
exports.MeSecurityController = MeSecurityController = __decorate([
    (0, common_1.UseGuards)(nextauth_jwt_guard_1.NextAuthJwtGuard),
    (0, common_1.Controller)('me/security'),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], MeSecurityController);
//# sourceMappingURL=me-security.controller.js.map