import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';
import { ApiError, ERROR_CODES, ErrorCode } from '@/core/constants/error-codes';
import { ApiException, RateLimitException } from '@/core/filters/api.exception';
import { safeErrorDetails } from '@/core/logging/safe-error';

const statusCodes: Record<number, ErrorCode> = {
  400: ERROR_CODES.BAD_REQUEST,
  401: ERROR_CODES.INVALID_SESSION,
  403: ERROR_CODES.ORIGIN_REJECTED,
  404: ERROR_CODES.NOT_FOUND,
  413: ERROR_CODES.PAYLOAD_TOO_LARGE,
  429: ERROR_CODES.RATE_LIMITED,
  500: ERROR_CODES.INTERNAL_ERROR,
  503: ERROR_CODES.DEPENDENCY_UNAVAILABLE,
};
const databaseErrors = new Set([
  'MongoNetworkError',
  'MongoNetworkTimeoutError',
  'MongoServerSelectionError',
  'MongooseServerSelectionError',
  'MongoNotConnectedError',
  'MongoTopologyClosedError',
  'MongoServerClosedError',
]);
function isApiError(value: unknown): value is ApiError {
  return (
    !!value &&
    typeof value === 'object' &&
    'code' in value &&
    Object.values(ERROR_CODES).some((code) => code === value.code) &&
    (!('field' in value) || typeof value.field === 'string')
  );
}

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);
  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    let status =
      exception instanceof HttpException ? exception.getStatus() : 500;
    if (exception instanceof Error && databaseErrors.has(exception.name))
      status = 503;
    // Express parser errors are not Nest HttpExceptions.
    if (exception && typeof exception === 'object' && 'type' in exception) {
      if (exception.type === 'entity.parse.failed') status = 400;
      if (exception.type === 'entity.too.large') status = 413;
      if (
        exception.type === 'encoding.unsupported' ||
        exception.type === 'charset.unsupported'
      )
        status = 415;
    }
    let errors: ApiError[] = [
      { code: statusCodes[status] ?? ERROR_CODES.HTTP_ERROR },
    ];
    if (exception instanceof HttpException) {
      const body: unknown = exception.getResponse();
      if (
        body &&
        typeof body === 'object' &&
        'errors' in body &&
        Array.isArray(body.errors) &&
        body.errors.length &&
        body.errors.every(isApiError)
      ) {
        errors = body.errors.map((error: ApiError) =>
          exception instanceof ApiException && error.field
            ? { code: error.code, field: error.field }
            : { code: error.code },
        );
      }
    }
    if (exception instanceof RateLimitException)
      response.setHeader('Retry-After', exception.retryAfterSeconds);
    if (status >= 500)
      this.logger.error({
        event: 'request_failed',
        status,
        ...safeErrorDetails(exception),
      });
    if (!response.headersSent) response.status(status).json({ errors });
  }
}
