import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { AppConfig, ConfigModule } from '@/core/config/config.module';
import { DatabaseModule } from '@/core/database/database.module';
import { RedisModule } from '@/core/redis/redis.module';
import { RedisRateLimitStorage } from '@/core/redis/redis-rate-limit.storage';
import { RateLimitGuard } from '@/core/guards/rate-limit.guard';
import { GlobalExceptionFilter } from '@/core/filters/global-exception.filter';
import { AuthModule } from '@/features/auth/auth.module';
import { HealthController } from '@/core/health/health.controller';

@Module({
  imports: [
    ConfigModule,
    DatabaseModule,
    RedisModule,
    ThrottlerModule.forRootAsync({
      inject: [AppConfig, RedisRateLimitStorage],
      useFactory: (config: AppConfig, storage: RedisRateLimitStorage) => ({
        storage,
        throttlers: [
          {
            name: 'resend',
            ttl: config.values.RATE_RESEND_TTL_MS,
            limit: config.values.RATE_RESEND_LIMIT,
            skipIf: (context) =>
              context.getHandler().name !== 'resendVerification',
          },
          {
            name: 'verify',
            ttl: config.values.RATE_VERIFY_TTL_MS,
            limit: config.values.RATE_VERIFY_LIMIT,
            skipIf: (context) => context.getHandler().name !== 'verifyEmail',
          },
          {
            name: 'global',
            ttl: config.values.RATE_GLOBAL_TTL_MS,
            limit: config.values.RATE_GLOBAL_LIMIT,
          },
          {
            name: 'signup',
            ttl: config.values.RATE_SIGNUP_TTL_MS,
            limit: config.values.RATE_SIGNUP_LIMIT,
            skipIf: (context) => context.getHandler().name !== 'signup',
          },
          {
            name: 'signin',
            ttl: config.values.RATE_SIGNIN_TTL_MS,
            limit: config.values.RATE_SIGNIN_LIMIT,
            skipIf: (context) => context.getHandler().name !== 'signin',
          },
        ],
      }),
    }),
    AuthModule,
  ],
  providers: [
    { provide: APP_FILTER, useClass: GlobalExceptionFilter },
    { provide: APP_GUARD, useClass: RateLimitGuard },
  ],
  controllers: [HealthController],
})
export class AppModule {}
