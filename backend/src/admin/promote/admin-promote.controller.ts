import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import { AdminTokenGuard } from '../utils/admin-token.guard';

@UseGuards(AdminTokenGuard)
@Controller('admin')
export class AdminPromoteController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  @Post('promote')
  async promote(@Body() body: { email?: string; token?: string } | undefined) {
    const expected = this.config.get<string>('ADMIN_PROMOTE_TOKEN');
    if (!expected)
      return { message: 'ADMIN_PROMOTE_TOKEN chưa được cấu hình.' };

    const token = body?.token;
    if (!token || token !== expected) return { message: 'Unauthorized' };

    const email = body?.email?.toLowerCase()?.trim();
    if (!email) return { message: 'Thiếu email' };

    const user = await this.prisma.user.update({
      where: { email },
      data: { role: 'ADMIN' },
      select: { id: true, email: true, role: true },
    });

    return { user };
  }
}
