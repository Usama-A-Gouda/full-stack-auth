import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ThrottlerStorage } from '@nestjs/throttler';
import { ThrottlerStorageRedisService } from '@nest-lab/throttler-storage-redis';
import { RedisService } from '@/core/redis/redis.service';
import { ERROR_CODES, errorBody } from '@/core/constants/error-codes';

@Injectable()
export class RedisRateLimitStorage implements ThrottlerStorage {
  private readonly storage: ThrottlerStorageRedisService;

  constructor(redis: RedisService) {
    this.storage = new ThrottlerStorageRedisService(redis.client);
  }

  async increment(
    ...args: Parameters<ThrottlerStorage['increment']>
  ): ReturnType<ThrottlerStorage['increment']> {
    try {
      return await this.storage.increment(...args);
    } catch {
      throw new ServiceUnavailableException(
        errorBody(ERROR_CODES.DEPENDENCY_UNAVAILABLE),
      );
    }
  }
}
