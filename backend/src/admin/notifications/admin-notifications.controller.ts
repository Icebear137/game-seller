import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { randomUUID } from 'crypto';

import { NotificationsService } from '../../notifications/notifications.service';
import { AdminTokenGuard } from '../utils/admin-token.guard';

@UseGuards(AdminTokenGuard)
@Controller('admin/notifications')
export class AdminNotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  /** Gửi thông báo hệ thống tới mọi user đang ACTIVE (tuỳ chọn nhận từng loại). */
  @Post('broadcast')
  async broadcast(
    @Body()
    body: {
      title?: string;
      body?: string;
    },
  ) {
    const title = body?.title?.trim();
    const text = body?.body?.trim();
    if (!title) return { message: 'Thiếu title.' };
    if (!text) return { message: 'Thiếu nội dung (body).' };
    const broadcastId = randomUUID();
    const result = await this.notifications.broadcastSystem({
      title,
      body: text,
      broadcastId,
    });
    return { ok: true, broadcastId, ...result };
  }
}
