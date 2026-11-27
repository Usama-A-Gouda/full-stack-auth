import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'node:crypto';
import { CookieOptions } from 'express';
import { AppConfig } from '@/core/config/config.module';
import { RedisService } from '@/core/redis/redis.service';
import { ERROR_CODES, errorBody } from '@/core/constants/error-codes';
import { SessionClaims } from '@/features/auth/auth.types';
import { sessionSchema } from '@/features/auth/auth.schema';

export const AUTH_COOKIE = 'auth_session';

@Injectable()
export class AuthSessionService {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: AppConfig,
    private readonly redis: RedisService,
  ) {}
  async issue(userId: string): Promise<string> {
    return this.jwt.signAsync(
      { sub: userId, jti: randomUUID() },
      {
        secret: this.config.values.JWT_SECRET,
        algorithm: 'HS256',
        expiresIn: this.config.values.JWT_EXPIRES_IN,
      },
    );
  }
  cookieOptions(): CookieOptions {
    return {
      httpOnly: true,
      secure: this.config.values.COOKIE_SECURE,
      sameSite: 'strict',
      path: '/',
    };
  }
  cookieMaxAge(): number {
    return this.config.values.JWT_EXPIRES_IN * 1000;
  }

  async authenticate(cookieHeader: string | undefined): Promise<SessionClaims> {
    let claims: SessionClaims;
    try {
      const matches = (cookieHeader ?? '')
        .split(';')
        .map((value) => value.trim())
        .filter((value) => value.startsWith(`${AUTH_COOKIE}=`));
      if (matches.length !== 1) throw new Error('Missing or duplicate session');
      const token = decodeURIComponent(
        matches[0].slice(AUTH_COOKIE.length + 1),
      );
      if (!token || token.length > 4096)
        throw new Error('Invalid session length');
      const payload: unknown = await this.jwt.verifyAsync(token, {
        secret: this.config.values.JWT_SECRET,
        algorithms: ['HS256'],
      });
      const result = sessionSchema.validate(payload, {
        convert: false,
        allowUnknown: false,
      });
      if (result.error) throw new Error('Invalid claims');
      claims = result.value;
      const now = Math.floor(Date.now() / 1000);
      if (claims.iat > now || claims.exp <= now)
        throw new Error('Invalid session time');
    } catch {
      throw new UnauthorizedException(errorBody(ERROR_CODES.INVALID_SESSION));
    }
    // Redis failures must stay 503, never turn into an invalid-session response.
    if (await this.redis.isRevoked(claims.jti))
      throw new UnauthorizedException(errorBody(ERROR_CODES.INVALID_SESSION));
    return claims;
  }
  async revoke(claims: SessionClaims): Promise<void> {
    await this.redis.revoke(claims.jti, claims.exp);
  }
}
