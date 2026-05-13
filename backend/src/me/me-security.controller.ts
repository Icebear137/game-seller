import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Patch,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';

import { NextAuthJwtGuard } from '../auth/nextauth-jwt.guard';
import { PrismaService } from '../prisma/prisma.service';

type AuthedReq = {
  user?: { sub?: string };
};

type ChangePasswordBody = {
  currentPassword?: string;
  newPassword?: string;
};

@UseGuards(NextAuthJwtGuard)
@Controller('me/security')
export class MeSecurityController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async summary(@Req() req: AuthedReq) {
    const userId = req.user?.sub;
    if (!userId) {
      throw new UnauthorizedException();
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

  @Patch('password')
  async changePassword(@Req() req: AuthedReq, @Body() body: ChangePasswordBody) {
    const userId = req.user?.sub;
    if (!userId) {
      throw new UnauthorizedException();
    }

    const newPassword = body?.newPassword?.trim() ?? '';
    if (newPassword.length < 6) {
      throw new BadRequestException('Mật khẩu mới cần ít nhất 6 ký tự.');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { password: true },
    });
    if (!user) {
      throw new BadRequestException('Không tìm thấy tài khoản.');
    }

    if (user.password) {
      const current = body?.currentPassword ?? '';
      const ok = await bcrypt.compare(current, user.password);
      if (!ok) {
        throw new BadRequestException('Mật khẩu hiện tại không đúng.');
      }
    }

    const hash = await bcrypt.hash(newPassword, 10);
    await this.prisma.user.update({
      where: { id: userId },
      data: { password: hash },
    });

    return { ok: true };
  }
}
