import {
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { NotificationsService } from '../../notifications/notifications.service';
import { PrismaService } from '../../prisma/prisma.service';
import { AdminTokenGuard } from '../utils/admin-token.guard';
import { slugify } from '../utils/slug';

type GameStatus = 'DRAFT' | 'PUBLISHED';
type GameSort = 'createdAtDesc' | 'createdAtAsc' | 'titleAsc' | 'titleDesc';

@UseGuards(AdminTokenGuard)
@Controller('admin/games')
export class AdminGamesController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  @Get()
  async list(
    @Query('q') q?: string,
    @Query('status') status?: GameStatus,
    @Query('sort') sort?: GameSort,
    @Query('take') take?: string,
    @Query('skip') skip?: string,
  ) {
    const takeN = Math.min(100, Math.max(1, Math.floor(Number(take ?? 20))));
    const skipN = Math.max(0, Math.floor(Number(skip ?? 0)));

    const query = q?.trim();
    const where: {
      status?: GameStatus;
      OR?: {
        title?: { contains: string; mode: 'insensitive' };
        slug?: { contains: string; mode: 'insensitive' };
      }[];
    } = {};
    if (status && (status === 'DRAFT' || status === 'PUBLISHED'))
      where.status = status;
    if (query) {
      where.OR = [
        { title: { contains: query, mode: 'insensitive' } },
        { slug: { contains: query, mode: 'insensitive' } },
      ];
    }

    const orderBy =
      sort === 'createdAtAsc'
        ? { createdAt: 'asc' as const }
        : sort === 'titleAsc'
          ? { title: 'asc' as const }
          : sort === 'titleDesc'
            ? { title: 'desc' as const }
            : { createdAt: 'desc' as const };

    const [total, items] = await Promise.all([
      this.prisma.game.count({ where }),
      this.prisma.game.findMany({
        where,
        orderBy,
        take: takeN,
        skip: skipN,
        select: {
          id: true,
          title: true,
          slug: true,
          coverUrl: true,
          price: true,
          discountPrice: true,
          stock: true,
          status: true,
          releaseAt: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
    ]);

    return { items, page: { take: takeN, skip: skipN, total } };
  }

  @Post()
  async create(
    @Body()
    body: {
      title?: string;
      slug?: string;
      description?: string;
      coverUrl?: string | null;
      price?: number;
      discountPrice?: number | null;
      status?: GameStatus;
      releaseAt?: string | null;
    },
  ) {
    const title = body?.title?.trim();
    const rawSlug = body?.slug?.trim();
    const description = body?.description?.trim() || null;
    const coverUrl = body?.coverUrl?.trim() || null;
    const price = Number(body?.price);
    const discountPrice =
      body?.discountPrice === null || body?.discountPrice === undefined
        ? null
        : Number(body.discountPrice);
    const status = body?.status ?? 'DRAFT';
    const releaseAt = body?.releaseAt ? new Date(body.releaseAt) : null;

    if (!title || !Number.isFinite(price) || price <= 0) {
      return { message: 'Thiếu title hoặc price không hợp lệ.' };
    }
    if (
      discountPrice !== null &&
      (!Number.isFinite(discountPrice) || discountPrice <= 0)
    ) {
      return { message: 'discountPrice không hợp lệ.' };
    }
    if (discountPrice !== null && discountPrice >= price) {
      return { message: 'discountPrice phải nhỏ hơn price.' };
    }
    if (body?.releaseAt !== undefined) {
      if (releaseAt && Number.isNaN(releaseAt.getTime())) {
        return { message: 'releaseAt không hợp lệ.' };
      }
    }

    const baseSlug = slugify(rawSlug || title);
    if (!baseSlug) return { message: 'Slug không hợp lệ.' };

    let slug = baseSlug;
    for (let i = 2; i < 50; i++) {
      const existed = await this.prisma.game.findUnique({ where: { slug } });
      if (!existed) break;
      slug = `${baseSlug}-${i}`;
    }
    const existedFinal = await this.prisma.game.findUnique({ where: { slug } });
    if (existedFinal) return { message: 'Slug đã tồn tại, hãy đổi slug.' };

    const game = await this.prisma.game.create({
      data: {
        title,
        slug,
        description,
        coverUrl,
        price,
        discountPrice,
        stock: 0,
        status,
        releaseAt,
      },
      select: {
        id: true,
        title: true,
        slug: true,
        coverUrl: true,
        price: true,
        discountPrice: true,
        stock: true,
        status: true,
        releaseAt: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    return { game };
  }

  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body()
    body: {
      title?: string;
      slug?: string;
      description?: string | null;
      coverUrl?: string | null;
      price?: number;
      discountPrice?: number | null;
      status?: GameStatus;
      releaseAt?: string | null;
    },
  ) {
    const data: Record<string, unknown> = {};

    if (body?.title !== undefined) {
      const title = body.title.trim();
      if (!title) return { message: 'Title không hợp lệ.' };
      data.title = title;
    }
    if (body?.description !== undefined) {
      data.description = body.description?.trim() || null;
    }
    if (body?.coverUrl !== undefined) {
      data.coverUrl = body.coverUrl?.trim() || null;
    }
    if (body?.price !== undefined) {
      const price = Number(body.price);
      if (!Number.isFinite(price) || price <= 0)
        return { message: 'Price không hợp lệ.' };
      data.price = price;
    }
    if (body?.discountPrice !== undefined) {
      const discountPrice =
        body.discountPrice === null ? null : Number(body.discountPrice);
      if (
        discountPrice !== null &&
        (!Number.isFinite(discountPrice) || discountPrice <= 0)
      ) {
        return { message: 'discountPrice không hợp lệ.' };
      }
      data.discountPrice = discountPrice;
    }
    if (body?.releaseAt !== undefined) {
      if (body.releaseAt === null) {
        data.releaseAt = null;
      } else {
        const d = new Date(body.releaseAt);
        if (Number.isNaN(d.getTime()))
          return { message: 'releaseAt không hợp lệ.' };
        data.releaseAt = d;
      }
    }
    if (body?.status !== undefined) {
      data.status = body.status;
    }
    if (body?.slug !== undefined) {
      const base = slugify(body.slug);
      if (!base) return { message: 'Slug không hợp lệ.' };
      let slug = base;
      for (let i = 2; i < 50; i++) {
        const existed = await this.prisma.game.findUnique({ where: { slug } });
        if (!existed || existed.id === id) break;
        slug = `${base}-${i}`;
      }
      const existedFinal = await this.prisma.game.findUnique({
        where: { slug },
      });
      if (existedFinal && existedFinal.id !== id)
        return { message: 'Slug đã tồn tại.' };
      data.slug = slug;
    }

    if (data.price !== undefined || data.discountPrice !== undefined) {
      const current = await this.prisma.game.findUnique({
        where: { id },
        select: { price: true, discountPrice: true },
      });
      if (!current) return { message: 'Not found' };
      const nextPrice = (data.price as number | undefined) ?? current.price;
      const nextDiscount =
        (data.discountPrice as number | null | undefined) ??
        current.discountPrice;
      if (nextDiscount !== null && nextDiscount >= nextPrice) {
        return { message: 'discountPrice phải nhỏ hơn price.' };
      }
    }

    const previous = await this.prisma.game.findUnique({
      where: { id },
      select: {
        price: true,
        discountPrice: true,
        title: true,
        slug: true,
      },
    });
    if (!previous) return { message: 'Not found' };

    const game = await this.prisma.game.update({
      where: { id },
      data,
      select: {
        id: true,
        title: true,
        slug: true,
        coverUrl: true,
        price: true,
        discountPrice: true,
        stock: true,
        status: true,
        releaseAt: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    await this.notifications.notifyWishlistPriceDrop(
      game.id,
      game.title,
      game.slug,
      previous.price,
      previous.discountPrice,
      game.price,
      game.discountPrice,
    );

    return { game };
  }

  @Patch(':id/categories')
  async setCategories(
    @Param('id') id: string,
    @Body() body: { categoryIds?: string[] } | undefined,
  ) {
    const categoryIds = Array.isArray(body?.categoryIds)
      ? body.categoryIds
          .filter((x) => typeof x === 'string' && x.trim())
          .map((x) => x.trim())
      : [];

    await this.prisma.$transaction(async (tx) => {
      await tx.gameCategory.deleteMany({ where: { gameId: id } });
      if (categoryIds.length > 0) {
        await tx.gameCategory.createMany({
          data: categoryIds.map((categoryId) => ({ gameId: id, categoryId })),
          skipDuplicates: true,
        });
      }
    });

    return { ok: true };
  }

  @Delete(':id')
  async remove(@Param('id') id: string) {
    const orderItemCount = await this.prisma.orderItem.count({
      where: { gameId: id },
    });
    if (orderItemCount > 0) {
      throw new ConflictException(
        'Không thể xóa game đã có trong lịch sử đơn hàng. Hãy gỡ (unpublish) hoặc ẩn game thay vì xóa.',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.gameCategory.deleteMany({ where: { gameId: id } });
      await tx.cartItem.deleteMany({ where: { gameId: id } });
      await tx.wishlist.deleteMany({ where: { gameId: id } });
      await tx.review.deleteMany({ where: { gameId: id } });
      await tx.gameRatingAgg.deleteMany({ where: { gameId: id } });
      await tx.gameKey.deleteMany({ where: { gameId: id } });
      await tx.game.delete({ where: { id } });
    });

    return { ok: true };
  }
}
