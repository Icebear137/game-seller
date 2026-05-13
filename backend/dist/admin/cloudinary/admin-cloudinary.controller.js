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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AdminCloudinaryController = void 0;
const crypto_1 = __importDefault(require("crypto"));
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const admin_token_guard_1 = require("../utils/admin-token.guard");
let AdminCloudinaryController = class AdminCloudinaryController {
    config;
    constructor(config) {
        this.config = config;
    }
    sign(body) {
        const cloudName = this.config.get('CLOUDINARY_CLOUD_NAME');
        const apiKey = this.config.get('CLOUDINARY_API_KEY');
        const apiSecret = this.config.get('CLOUDINARY_API_SECRET');
        if (!cloudName || !apiKey || !apiSecret) {
            return { message: 'Thiếu cấu hình Cloudinary env.' };
        }
        const folder = body?.folder?.trim() || 'game_seller/covers';
        const timestamp = Math.floor(Date.now() / 1000);
        const toSign = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
        const signature = crypto_1.default.createHash('sha1').update(toSign).digest('hex');
        return {
            cloudName,
            apiKey,
            folder,
            timestamp,
            signature,
        };
    }
};
exports.AdminCloudinaryController = AdminCloudinaryController;
__decorate([
    (0, common_1.Post)('sign'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AdminCloudinaryController.prototype, "sign", null);
exports.AdminCloudinaryController = AdminCloudinaryController = __decorate([
    (0, common_1.UseGuards)(admin_token_guard_1.AdminTokenGuard),
    (0, common_1.Controller)('admin/cloudinary'),
    __metadata("design:paramtypes", [config_1.ConfigService])
], AdminCloudinaryController);
//# sourceMappingURL=admin-cloudinary.controller.js.map