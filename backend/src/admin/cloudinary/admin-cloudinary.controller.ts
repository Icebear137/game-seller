import crypto from 'crypto';
import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { AdminTokenGuard } from '../utils/admin-token.guard';

@UseGuards(AdminTokenGuard)
@Controller('admin/cloudinary')
export class AdminCloudinaryController {
  constructor(private readonly config: ConfigService) {}

  @Post('sign')
  sign(@Body() body: { folder?: string } | undefined) {
    const cloudName = this.config.get<string>('CLOUDINARY_CLOUD_NAME');
    const apiKey = this.config.get<string>('CLOUDINARY_API_KEY');
    const apiSecret = this.config.get<string>('CLOUDINARY_API_SECRET');

    if (!cloudName || !apiKey || !apiSecret) {
      return { message: 'Thiếu cấu hình Cloudinary env.' };
    }

    const folder = body?.folder?.trim() || 'game_seller/covers';
    const timestamp = Math.floor(Date.now() / 1000);

    const toSign = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
    const signature = crypto.createHash('sha1').update(toSign).digest('hex');

    return {
      cloudName,
      apiKey,
      folder,
      timestamp,
      signature,
    };
  }
}
