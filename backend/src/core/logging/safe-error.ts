import { EnvironmentValidationError } from '@/core/config/environment';

export class StartupDependencyError extends Error {
  constructor(readonly dependency: 'mongodb' | 'redis' | 'user-index') {
    super('Required dependency initialization failed');
  }
}

export function safeErrorDetails(error: unknown): Record<string, unknown> {
  if (error instanceof EnvironmentValidationError)
    return { reason: 'INVALID_ENVIRONMENT', fields: error.fields };
  if (error instanceof StartupDependencyError)
    return {
      reason: 'DEPENDENCY_CONNECTION_FAILED',
      dependency: error.dependency,
    };
  if (
    error &&
    typeof error === 'object' &&
    'code' in error &&
    typeof error.code === 'string' &&
    ['EADDRINUSE', 'EACCES', 'ECONNREFUSED', 'ETIMEDOUT', 'ENOTFOUND'].includes(
      error.code,
    )
  ) {
    return { reason: error.code };
  }
  return { reason: 'UNEXPECTED_ERROR' };
}
