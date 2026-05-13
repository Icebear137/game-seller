import {
  Controller,
  Get,
  Param,
  Patch,
  Query,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';

import { NextAuthJwtGuard } from '../auth/nextauth-jwt.guard';
import { NotificationsService } from '../notifications/notifications.service';

type AuthedReq = {
  user?: { sub?: string };
};

@UseGuards(NextAuthJwtGuard)
@Controller('me/notifications')
export class MeNotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  async list(
    @Req() req: AuthedReq,
    @Query('take') takeRaw?: string,
    @Query('cursor') cursor?: string,
  ) {
    const userId = req.user?.sub;
    if (!userId) throw new UnauthorizedException();
    const take = Math.min(Math.max(Number(takeRaw ?? 40) || 40, 1), 100);
    return this.notifications.listForUser({
      userId,
      take,
      cursor: cursor?.trim() ? cursor.trim() : null,
    });
  }

  @Patch('read-all')
  async markAll(@Req() req: AuthedReq) {
    const userId = req.user?.sub;
    if (!userId) throw new UnauthorizedException();
    await this.notifications.markAllRead(userId);
    return { ok: true };
  }

  @Patch(':id/read')
  async markOne(@Req() req: AuthedReq, @Param('id') id: string) {
    const userId = req.user?.sub;
    if (!userId) throw new UnauthorizedException();
    const ok = await this.notifications.markRead(userId, id);
    if (!ok) return { message: 'Không tìm thấy thông báo.' };
    return { ok: true };
  }
}
