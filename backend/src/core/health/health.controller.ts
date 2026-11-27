import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection, STATES } from 'mongoose';
import { RedisService } from '@/core/redis/redis.service';
import { ERROR_CODES, errorBody } from '@/core/constants/error-codes';

@Controller('health')
export class HealthController {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    private readonly redis: RedisService,
  ) {}

  @Get('ready')
  async ready(): Promise<{ status: 'ok' }> {
    try {
      if (this.connection.readyState !== STATES.connected) throw new Error();
      await Promise.all([
        this.connection.getClient().db().admin().ping(),
        this.redis.client.ping(),
      ]);
      return { status: 'ok' };
    } catch {
      throw new ServiceUnavailableException(
        errorBody(ERROR_CODES.DEPENDENCY_UNAVAILABLE),
      );
    }
  }
}
