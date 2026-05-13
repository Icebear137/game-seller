import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class AdminTokenGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<{
      headers: Record<string, string | string[] | undefined>;
    }>();
    const expected = this.config.get<string>('ADMIN_API_TOKEN');
    if (!expected) {
      throw new UnauthorizedException('ADMIN_API_TOKEN is not configured');
    }

    const got = req.headers['x-admin-token'];
    const gotToken = Array.isArray(got) ? got[0] : got;

    if (typeof gotToken !== 'string' || gotToken !== expected) {
      throw new UnauthorizedException('Unauthorized');
    }
    return true;
  }
}
