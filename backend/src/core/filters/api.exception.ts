import { HttpException } from '@nestjs/common';
import { ApiError, ERROR_CODES } from '@/core/constants/error-codes';

// Fields in this exception must come from static application schemas/literals.
// Fields from arbitrary HttpExceptions are stripped by the global filter.
export class ApiException extends HttpException {
  constructor(status: number, errors: ApiError[]) {
    super({ errors }, status);
  }
}

export class RateLimitException extends ApiException {
  readonly retryAfterSeconds: number;
  constructor(seconds: number) {
    super(429, [{ code: ERROR_CODES.RATE_LIMITED }]);
    this.retryAfterSeconds = Math.max(1, Math.ceil(seconds));
  }
}
