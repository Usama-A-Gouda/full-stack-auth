import { Global, Injectable, Module } from '@nestjs/common';
import { validateEnvironment } from '@/core/config/environment';

@Injectable()
export class AppConfig {
  readonly values = validateEnvironment(process.env);
}

@Global()
@Module({ providers: [AppConfig], exports: [AppConfig] })
export class ConfigModule {}
