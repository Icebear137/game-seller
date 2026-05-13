import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import jwt from 'jsonwebtoken';
import { jwtDecrypt } from 'jose';
import hkdf from '@panva/hkdf';

type NextAuthJwtPayload = {
  sub?: string;
  email?: string;
  role?: 'USER' | 'ADMIN';
  status?: 'ACTIVE' | 'BANNED';
};

@Injectable()
export class NextAuthJwtGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<{
      headers: Record<string, string | string[] | undefined>;
      user?: NextAuthJwtPayload;
    }>();

    const auth = req.headers.authorization;
    const authHeader = Array.isArray(auth) ? auth[0] : auth;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing bearer token');
    }

    const token = authHeader.slice('Bearer '.length).trim();
    const secret =
      this.config.get<string>('NEXTAUTH_SECRET') ??
      this.config.get<string>('AUTH_SECRET');
    if (!secret) {
      throw new UnauthorizedException('Missing NEXTAUTH_SECRET');
    }

    // NextAuth v4 thường dùng JWT dạng JWE (encrypted), jsonwebtoken.verify sẽ fail.
    // Ta thử verify kiểu JWT trước, nếu fail thì thử decrypt JWE bằng jose.
    try {
      const payload = jwt.verify(token, secret) as NextAuthJwtPayload;
      if (!payload?.sub) throw new UnauthorizedException('Invalid token');
      req.user = payload;
      return true;
    } catch {
      try {
        const secretBytes = new TextEncoder().encode(secret);
        // NextAuth v4: derive key bằng HKDF (sha256), salt = "", info = "NextAuth.js Generated Encryption Key"
        // 32 bytes cho A256GCM.
        const encKey = await hkdf(
          'sha256',
          secretBytes,
          '',
          'NextAuth.js Generated Encryption Key',
          32,
        );
        const { payload } = await jwtDecrypt(token, encKey, {
          clockTolerance: '60s',
        });
        const p = payload as unknown as NextAuthJwtPayload;
        if (!p?.sub) throw new UnauthorizedException('Invalid token');
        req.user = p;
        return true;
      } catch {
        throw new UnauthorizedException('Invalid token');
      }
    }
  }
}
