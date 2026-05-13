import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { NotificationsService } from '../../notifications/notifications.service';
import { PrismaService } from '../../prisma/prisma.service';
import { AdminTokenGuard } from '../utils/admin-token.guard';

type UserRole = 'USER' | 'ADMIN';
type UserStatus = 'ACTIVE' | 'BANNED';

@UseGuards(AdminTokenGuard)
@Controller('admin/users')
export class AdminUsersController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  @Get()
  async list(
    @Query('q') q?: string,
    @Query('role') role?: UserRole,
    @Query('status') status?: UserStatus,
    @Query('take') takeRaw?: string,
    @Query('skip') skipRaw?: string,
  ) {
    const take = Math.min(Math.max(Number(takeRaw ?? 30) || 30, 1), 100);
    const skip = Math.max(Number(skipRaw ?? 0) || 0, 0);
    const query = q?.trim();

    const where: Prisma.UserWhereInput = {};
    if (role && ['USER', 'ADMIN'].includes(role)) where.role = role;
    if (status && ['ACTIVE', 'BANNED'].includes(status)) where.status = status;
    if (query) {
      where.OR = [
        { email: { contains: query, mode: 'insensitive' } },
        { name: { contains: query, mode: 'insensitive' } },
        { id: { contains: query, mode: 'insensitive' } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take,
        skip,
        select: {
          id: true,
          email: true,
          name: true,
          image: true,
          role: true,
          status: true,
          createdAt: true,
          updatedAt: true,
          _count: { select: { orders: true } },
        },
      }),
      this.prisma.user.count({ where }),
    ]);

    return { items, page: { take, skip, total } };
  }

  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body()
    body:
      | {
          role?: UserRole;
          status?: UserStatus;
        }
      | undefined,
  ) {
    const role = body?.role;
    const status = body?.status;
    if (role && !['USER', 'ADMIN'].includes(role)) {
      return { message: 'role không hợp lệ' };
    }
    if (status && !['ACTIVE', 'BANNED'].includes(status)) {
      return { message: 'status không hợp lệ' };
    }

    const before = await this.prisma.user.findUnique({
      where: { id },
      select: { status: true },
    });
    if (!before) {
      return { message: 'Không tìm thấy user.' };
    }

    const user = await this.prisma.user.update({
      where: { id },
      data: {
        ...(role ? { role } : {}),
        ...(status ? { status } : {}),
      },
      select: {
        id: true,
        email: true,
        name: true,
        image: true,
        role: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (status === 'BANNED' && before.status !== 'BANNED') {
      await this.notifications.notifyUserBanned(id);
    }

    return { user };
  }
}
