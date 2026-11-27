import { ConsoleLogger, INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from '@/app.module';
import { AppConfig } from '@/core/config/config.module';
import { configureApp } from '@/core/config/configure-app';
import { safeErrorDetails } from '@/core/logging/safe-error';

const logger = new ConsoleLogger({ json: true });
async function bootstrap(): Promise<void> {
  let app: INestApplication | undefined;
  try {
    // Avoid Nest logging raw DI/database exceptions containing connection secrets.
    const application = await NestFactory.create<NestExpressApplication>(
      AppModule,
      { logger: false, abortOnError: false, bodyParser: false },
    );
    app = application;
    configureApp(application);
    const document = SwaggerModule.createDocument(
      application,
      new DocumentBuilder()
        .setTitle('Full Stack Authentication API')
        .setDescription(
          'Joi validates requests. Browser state-changing requests require the exact frontend Origin. Use the local frontend /docs proxy for Try it out with HttpOnly cookies.',
        )
        .setVersion('1.0')
        .addCookieAuth(
          'auth_session',
          { type: 'apiKey', in: 'cookie', name: 'auth_session' },
          'auth_session',
        )
        .build(),
    );
    SwaggerModule.setup('docs', application, document, {
      swaggerOptions: { withCredentials: true },
    });
    await application.init();
    application.useLogger(logger);
    await application.listen(
      application.get(AppConfig).values.PORT,
      application.get(AppConfig).values.HOST,
    );
    logger.log({ event: 'application_started' });
  } catch (error: unknown) {
    logger.error({ event: 'bootstrap_failed', ...safeErrorDetails(error) });
    if (app) await app.close().catch(() => undefined);
    // A failed DI bootstrap may leave partially created dependency handles alive.
    process.exit(1);
  }
}
void bootstrap();
