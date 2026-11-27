import { ExecutionContext, Injectable } from '@nestjs/common';
import { ThrottlerGuard, ThrottlerLimitDetail } from '@nestjs/throttler';
import { createHash } from 'node:crypto';
import { RateLimitException } from '@/core/filters/api.exception';

@Injectable()
export class RateLimitGuard extends ThrottlerGuard {
  protected generateKey(
    _context: ExecutionContext,
    tracker: string,
    name: string,
  ): string {
    // The global counter is shared across routes, not one counter per handler.
    return createHash('sha256').update(`${name}:${tracker}`).digest('hex');
  }
  protected throwThrottlingException(
    _context: ExecutionContext,
    detail: ThrottlerLimitDetail,
  ): Promise<void> {
    return Promise.reject(new RateLimitException(detail.timeToBlockExpire));
  }
}
