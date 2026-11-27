import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import Redis from 'ioredis';
import { AppConfig } from '@/core/config/config.module';
import { ERROR_CODES, errorBody } from '@/core/constants/error-codes';
import { StartupDependencyError } from '@/core/logging/safe-error';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  readonly client: Redis;
  private readonly logger = new Logger(RedisService.name);
  constructor(config: AppConfig) {
    this.client = new Redis({
      host: config.values.REDIS_HOST,
      port: config.values.REDIS_PORT,
      db: config.values.REDIS_DB,
      lazyConnect: true,
      enableOfflineQueue: false,
      maxRetriesPerRequest: 0,
      connectTimeout: 3000,
      commandTimeout: 2000,
      retryStrategy: (attempt: number) => Math.min(attempt * 250, 2000),
    });
    this.client.on('error', () =>
      this.logger.error({ event: 'redis_connection_error' }),
    );
  }
  async onModuleInit(): Promise<void> {
    try {
      await this.client.connect();
      await this.client.ping();
    } catch {
      this.client.disconnect();
      throw new StartupDependencyError('redis');
    }
  }
  onModuleDestroy(): void {
    this.client.disconnect();
  }

  async isRevoked(jti: string): Promise<boolean> {
    try {
      return (await this.client.exists(`auth:revoked:${jti}`)) === 1;
    } catch {
      throw new ServiceUnavailableException(
        errorBody(ERROR_CODES.DEPENDENCY_UNAVAILABLE),
      );
    }
  }
  async revoke(jti: string, exp: number): Promise<void> {
    const ttl = exp - Math.floor(Date.now() / 1000);
    if (ttl <= 0) return;
    try {
      await this.client.set(`auth:revoked:${jti}`, '1', 'EX', ttl);
    } catch {
      throw new ServiceUnavailableException(
        errorBody(ERROR_CODES.DEPENDENCY_UNAVAILABLE),
      );
    }
  }
}
