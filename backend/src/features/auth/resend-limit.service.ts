import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { createHmac } from 'node:crypto';
import { AppConfig } from '@/core/config/config.module';
import { ERROR_CODES, errorBody } from '@/core/constants/error-codes';
import { RateLimitException } from '@/core/filters/api.exception';
import { RedisService } from '@/core/redis/redis.service';

const COOLDOWN_MS = 60_000;
const WINDOW_MS = 600_000;
const RESEND_LIMIT = 3;

@Injectable()
export class ResendLimitService {
  constructor(
    private readonly redis: RedisService,
    private readonly config: AppConfig,
  ) {}

  private keys(email: string): { cooldown: string; resends: string } {
    const account = createHmac('sha256', this.config.values.OTP_HMAC_SECRET)
      .update(`account:${email}`)
      .digest('hex');
    const prefix = `auth:verification:${account}`;
    return { cooldown: `${prefix}:cooldown`, resends: `${prefix}:resends` };
  }

  async startInitialCooldown(email: string): Promise<void> {
    try {
      const result = await this.redis.client.set(
        this.keys(email).cooldown,
        '1',
        'PX',
        COOLDOWN_MS,
      );
      if (result !== 'OK') throw new Error('Unexpected Redis result');
    } catch {
      throw new ServiceUnavailableException(
        errorBody(ERROR_CODES.DEPENDENCY_UNAVAILABLE),
      );
    }
  }

  async reserveResend(email: string): Promise<void> {
    const { cooldown, resends } = this.keys(email);
    try {
      const reserved = await this.redis.client.set(
        cooldown,
        '1',
        'PX',
        COOLDOWN_MS,
        'NX',
      );
      if (reserved === null) {
        const cooldownLeft = await this.redis.client.pttl(cooldown);
        if (cooldownLeft === -1) throw new Error('Cooldown has no deadline');
        const count = await this.redis.client.get(resends);
        if (count !== null && !/^\d+$/.test(count))
          throw new Error('Invalid resend count');
        const quotaLeft =
          count !== null && Number(count) >= RESEND_LIMIT
            ? await this.redis.client.pttl(resends)
            : 0;
        if (quotaLeft === -1) throw new Error('Resend quota has no deadline');
        throw new RateLimitException(
          Math.max(cooldownLeft, quotaLeft, 0) / 1000,
        );
      }
      if (reserved !== 'OK') throw new Error('Unexpected Redis result');

      // EXPIRE NX sets the window only on the first increment.
      const result = await this.redis.client
        .multi()
        .incr(resends)
        .pexpire(resends, WINDOW_MS, 'NX')
        .exec();
      if (
        !result ||
        result.length !== 2 ||
        result[0][0] !== null ||
        typeof result[0][1] !== 'number' ||
        result[1][0] !== null ||
        (result[1][1] !== 0 && result[1][1] !== 1)
      )
        throw new Error('Invalid Redis transaction result');
      if (result[0][1] > RESEND_LIMIT) {
        const remaining = await this.redis.client.pttl(resends);
        if (remaining === -1) throw new Error('Resend quota has no deadline');
        throw new RateLimitException(Math.max(remaining, COOLDOWN_MS) / 1000);
      }
    } catch (error: unknown) {
      if (error instanceof RateLimitException) throw error;
      throw new ServiceUnavailableException(
        errorBody(ERROR_CODES.DEPENDENCY_UNAVAILABLE),
      );
    }
  }
}
