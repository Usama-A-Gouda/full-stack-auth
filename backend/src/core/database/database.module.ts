import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AppConfig } from '@/core/config/config.module';
import { StartupDependencyError } from '@/core/logging/safe-error';

@Module({
  imports: [
    MongooseModule.forRootAsync({
      inject: [AppConfig],
      useFactory: (config: AppConfig) => ({
        uri: config.values.MONGODB_URI,
        serverSelectionTimeoutMS: 3000,
        connectTimeoutMS: 3000,
        socketTimeoutMS: 5000,
        bufferCommands: false,
        retryAttempts: 1,
        connectionErrorFactory: () => new StartupDependencyError('mongodb'),
      }),
    }),
  ],
})
export class DatabaseModule {}
