import { Global, Module } from '@nestjs/common';
import { RedisService } from '@/core/redis/redis.service';
import { RedisRateLimitStorage } from '@/core/redis/redis-rate-limit.storage';

@Global()
@Module({
  providers: [RedisService, RedisRateLimitStorage],
  exports: [RedisService, RedisRateLimitStorage],
})
export class RedisModule {}
