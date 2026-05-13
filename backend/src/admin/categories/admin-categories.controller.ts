import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AdminTokenGuard } from '../utils/admin-token.guard';
import { slugify } from '../utils/slug';

@UseGuards(AdminTokenGuard)
@Controller('admin/categories')
export class AdminCategoriesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list(
    @Query('q') q?: string,
    @Query('sort') sort?: 'nameAsc' | 'nameDesc',
    @Query('take') take?: string,
    @Query('skip') skip?: string,
  ) {
    const takeN = Math.min(200, Math.max(1, Math.floor(Number(take ?? 50))));
    const skipN = Math.max(0, Math.floor(Number(skip ?? 0)));

    const query = q?.trim();
    const where = query
      ? {
          OR: [
            { name: { contains: query, mode: 'insensitive' as const } },
            { slug: { contains: query, mode: 'insensitive' as const } },
          ],
        }
      : {};

    const orderBy =
      sort === 'nameDesc'
        ? { name: 'desc' as const }
        : { name: 'asc' as const };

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

  @Post()
  async create(
    @Body()
    body:
      | { name?: string; slug?: string; parentId?: string | null }
      | undefined,
  ) {
    const name = body?.name?.trim();
    const rawSlug = body?.slug?.trim();
    const parentId = body?.parentId ?? null;
    if (!name) return { message: 'Thiếu name.' };

    const baseSlug = slugify(rawSlug || name);
    if (!baseSlug) return { message: 'Slug không hợp lệ.' };

    let slug = baseSlug;
    for (let i = 2; i < 50; i++) {
      const existed = await this.prisma.category.findUnique({
        where: { slug },
      });
      if (!existed) break;
      slug = `${baseSlug}-${i}`;
    }
    const existedFinal = await this.prisma.category.findUnique({
      where: { slug },
    });
    if (existedFinal) return { message: 'Slug đã tồn tại.' };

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

  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body()
    body:
      | { name?: string; slug?: string; parentId?: string | null }
      | undefined,
  ) {
    const data: Record<string, unknown> = {};
    if (body?.name !== undefined) {
      const name = body.name.trim();
      if (!name) return { message: 'Name không hợp lệ.' };
      data.name = name;
    }
    if (body?.parentId !== undefined) {
      data.parentId = body.parentId ?? null;
    }
    if (body?.slug !== undefined) {
      const base = slugify(body.slug);
      if (!base) return { message: 'Slug không hợp lệ.' };
      let slug = base;
      for (let i = 2; i < 50; i++) {
        const existed = await this.prisma.category.findUnique({
          where: { slug },
        });
        if (!existed || existed.id === id) break;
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

  @Delete(':id')
  async remove(@Param('id') id: string) {
    await this.prisma.gameCategory.deleteMany({ where: { categoryId: id } });
    await this.prisma.category.delete({ where: { id } });
    return { ok: true };
  }
}
