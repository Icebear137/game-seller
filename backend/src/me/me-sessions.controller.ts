import {
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';

import { NextAuthJwtGuard } from '../auth/nextauth-jwt.guard';
import { PrismaService } from '../prisma/prisma.service';

type AuthedReq = {
  user?: { sub?: string };
};

@UseGuards(NextAuthJwtGuard)
@Controller('me/sessions')
export class MeSessionsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list(@Req() req: AuthedReq) {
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

  @Delete(':id')
  async remove(@Req() req: AuthedReq, @Param('id') id: string) {
    const userId = req.user?.sub;
    if (!userId) {
      throw new UnauthorizedException();
    }

    const result = await this.prisma.session.deleteMany({
      where: { id, userId },
    });

    if (result.count === 0) {
      throw new NotFoundException('Không tìm thấy phiên.');
    }

    return { ok: true };
  }
}
