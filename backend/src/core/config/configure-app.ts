import { ForbiddenException, Logger } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { randomUUID } from 'node:crypto';
import { AppConfig } from '@/core/config/config.module';
import { ERROR_CODES, errorBody } from '@/core/constants/error-codes';

export function configureApp(app: NestExpressApplication): void {
  const origin = app.get(AppConfig).values.FRONTEND_URL;
  const logger = new Logger('HTTP');
  app.set('trust proxy', false);
  app.use(helmet());
  app.use((req: Request, res: Response, next: NextFunction) => {
    const started = Date.now();
    const requestId = randomUUID();
    res.setHeader('X-Request-Id', requestId);
    res.setHeader('Cache-Control', 'no-store');
    res.on('finish', () =>
      logger.log({
        event: 'request_completed',
        requestId,
        method: ['GET', 'POST', 'OPTIONS', 'HEAD'].includes(req.method)
          ? req.method
          : 'OTHER',
        route: registeredRoute(req),
        status: res.statusCode,
        durationMs: Date.now() - started,
      }),
    );
    if (
      !['GET', 'HEAD', 'OPTIONS'].includes(req.method) &&
      req.headers.origin !== origin
    ) {
      next(new ForbiddenException(errorBody(ERROR_CODES.ORIGIN_REJECTED)));
      return;
    }
    next();
  });
  app.enableCors({
    origin: (requestOrigin, callback) => {
      if (requestOrigin === undefined) {
        callback(null, false);
        return;
      }
      if (requestOrigin === origin) {
        callback(null, true);
        return;
      }
      callback(new ForbiddenException(errorBody(ERROR_CODES.ORIGIN_REJECTED)));
    },
    credentials: true,
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type'],
  });
  app.useBodyParser('json', { limit: '16kb' });
  app.enableShutdownHooks();
}

function registeredRoute(request: Request): string {
  const route: unknown = request.route;
  // Express stores its registered route template here, never substituted params/query.
  return route &&
    typeof route === 'object' &&
    'path' in route &&
    typeof route.path === 'string'
    ? route.path
    : 'unmatched';
}
