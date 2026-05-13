import {
  Body,
  Controller,
  Get,
  Patch,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';

import { NextAuthJwtGuard } from '../auth/nextauth-jwt.guard';
import type { StoredNotificationPrefs } from '../notifications/notifications.service';
import { NotificationsService } from '../notifications/notifications.service';

type AuthedReq = {
  user?: { sub?: string };
};

@UseGuards(NextAuthJwtGuard)
@Controller('me/notification-preferences')
export class MeNotificationPreferencesController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  async get(@Req() req: AuthedReq) {
    const userId = req.user?.sub;
    if (!userId) throw new UnauthorizedException();
    return this.notifications.getPrefsForUser(userId);
  }

  @Patch()
  async patch(
    @Req() req: AuthedReq,
    @Body()
    body: {
      types?: Record<string, boolean>;
      email?: StoredNotificationPrefs['email'];
    },
  ) {
    const userId = req.user?.sub;
    if (!userId) throw new UnauthorizedException();
    return this.notifications.updatePrefsForUser(userId, body ?? {});
  }
}
