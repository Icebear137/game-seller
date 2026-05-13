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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.NextAuthJwtGuard = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const jose_1 = require("jose");
const hkdf_1 = __importDefault(require("@panva/hkdf"));
let NextAuthJwtGuard = class NextAuthJwtGuard {
    config;
    constructor(config) {
        this.config = config;
    }
    async canActivate(context) {
        const req = context.switchToHttp().getRequest();
        const auth = req.headers.authorization;
        const authHeader = Array.isArray(auth) ? auth[0] : auth;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            throw new common_1.UnauthorizedException('Missing bearer token');
        }
        const token = authHeader.slice('Bearer '.length).trim();
        const secret = this.config.get('NEXTAUTH_SECRET') ??
            this.config.get('AUTH_SECRET');
        if (!secret) {
            throw new common_1.UnauthorizedException('Missing NEXTAUTH_SECRET');
        }
        try {
            const payload = jsonwebtoken_1.default.verify(token, secret);
            if (!payload?.sub)
                throw new common_1.UnauthorizedException('Invalid token');
            req.user = payload;
            return true;
        }
        catch {
            try {
                const secretBytes = new TextEncoder().encode(secret);
                const encKey = await (0, hkdf_1.default)('sha256', secretBytes, '', 'NextAuth.js Generated Encryption Key', 32);
                const { payload } = await (0, jose_1.jwtDecrypt)(token, encKey, {
                    clockTolerance: '60s',
                });
                const p = payload;
                if (!p?.sub)
                    throw new common_1.UnauthorizedException('Invalid token');
                req.user = p;
                return true;
            }
            catch {
                throw new common_1.UnauthorizedException('Invalid token');
            }
        }
    }
};
exports.NextAuthJwtGuard = NextAuthJwtGuard;
exports.NextAuthJwtGuard = NextAuthJwtGuard = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService])
], NextAuthJwtGuard);
//# sourceMappingURL=nextauth-jwt.guard.js.map