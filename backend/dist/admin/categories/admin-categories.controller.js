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
exports.AdminCategoriesController = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const admin_token_guard_1 = require("../utils/admin-token.guard");
const slug_1 = require("../utils/slug");
let AdminCategoriesController = class AdminCategoriesController {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async list(q, sort, take, skip) {
        const takeN = Math.min(200, Math.max(1, Math.floor(Number(take ?? 50))));
        const skipN = Math.max(0, Math.floor(Number(skip ?? 0)));
        const query = q?.trim();
        const where = query
            ? {
                OR: [
                    { name: { contains: query, mode: 'insensitive' } },
                    { slug: { contains: query, mode: 'insensitive' } },
                ],
            }
            : {};
        const orderBy = sort === 'nameDesc'
            ? { name: 'desc' }
            : { name: 'asc' };
        const [total, items] = await Promise.all([
            this.prisma.category.count({ where }),
            this.prisma.category.findMany({
                where,
                orderBy,
                take: takeN,
                skip: skipN,
                select: {
                    id: true,
                    name: true,
                    slug: true,
                    parentId: true,
                },
            }),
        ]);
        return { items, page: { take: takeN, skip: skipN, total } };
    }
    async create(body) {
        const name = body?.name?.trim();
        const rawSlug = body?.slug?.trim();
        const parentId = body?.parentId ?? null;
        if (!name)
            return { message: 'Thiếu name.' };
        const baseSlug = (0, slug_1.slugify)(rawSlug || name);
        if (!baseSlug)
            return { message: 'Slug không hợp lệ.' };
        let slug = baseSlug;
        for (let i = 2; i < 50; i++) {
            const existed = await this.prisma.category.findUnique({
                where: { slug },
            });
            if (!existed)
                break;
            slug = `${baseSlug}-${i}`;
        }
        const existedFinal = await this.prisma.category.findUnique({
            where: { slug },
        });
        if (existedFinal)
            return { message: 'Slug đã tồn tại.' };
        const category = await this.prisma.category.create({
            data: {
                name,
                slug,
                parentId,
            },
            select: { id: true, name: true, slug: true, parentId: true },
        });
        return { category };
    }
    async update(id, body) {
        const data = {};
        if (body?.name !== undefined) {
            const name = body.name.trim();
            if (!name)
                return { message: 'Name không hợp lệ.' };
            data.name = name;
        }
        if (body?.parentId !== undefined) {
            data.parentId = body.parentId ?? null;
        }
        if (body?.slug !== undefined) {
            const base = (0, slug_1.slugify)(body.slug);
            if (!base)
                return { message: 'Slug không hợp lệ.' };
            let slug = base;
            for (let i = 2; i < 50; i++) {
                const existed = await this.prisma.category.findUnique({
                    where: { slug },
                });
                if (!existed || existed.id === id)
                    break;
                slug = `${base}-${i}`;
            }
            const existedFinal = await this.prisma.category.findUnique({
                where: { slug },
            });
            if (existedFinal && existedFinal.id !== id)
                return { message: 'Slug đã tồn tại.' };
            data.slug = slug;
        }
        const category = await this.prisma.category.update({
            where: { id },
            data,
            select: { id: true, name: true, slug: true, parentId: true },
        });
        return { category };
    }
    async remove(id) {
        await this.prisma.gameCategory.deleteMany({ where: { categoryId: id } });
        await this.prisma.category.delete({ where: { id } });
        return { ok: true };
    }
};
exports.AdminCategoriesController = AdminCategoriesController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Query)('q')),
    __param(1, (0, common_1.Query)('sort')),
    __param(2, (0, common_1.Query)('take')),
    __param(3, (0, common_1.Query)('skip')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, String]),
    __metadata("design:returntype", Promise)
], AdminCategoriesController.prototype, "list", null);
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AdminCategoriesController.prototype, "create", null);
__decorate([
    (0, common_1.Patch)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], AdminCategoriesController.prototype, "update", null);
__decorate([
    (0, common_1.Delete)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], AdminCategoriesController.prototype, "remove", null);
exports.AdminCategoriesController = AdminCategoriesController = __decorate([
    (0, common_1.UseGuards)(admin_token_guard_1.AdminTokenGuard),
    (0, common_1.Controller)('admin/categories'),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], AdminCategoriesController);
//# sourceMappingURL=admin-categories.controller.js.map