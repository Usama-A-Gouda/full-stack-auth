import { validateEnvironment, EnvironmentValidationError } from './environment';
import {
  safeErrorDetails,
  StartupDependencyError,
} from '../logging/safe-error';
import { testConfig } from '../../../test/test-config';

describe('Environment validation and safe diagnostics', () => {
  it('coerces environment values and supplies rate/session defaults', () => {
    const { values } = testConfig({ PORT: '3100', COOKIE_SECURE: 'false' });
    expect(values.PORT).toBe(3100);
    expect(values.COOKIE_SECURE).toBe(false);
    expect(values.JWT_EXPIRES_IN).toBe(3600);
    expect(values.RATE_GLOBAL_LIMIT).toBe(100);
  });
  it.each([
    { OTP_HMAC_SECRET: '' },
    { OTP_HMAC_SECRET: 'short' },
    { OTP_TTL_SECONDS: '301' },
    { SMTP_HOST: '' },
    { SMTP_FROM: 'invalid' },
    { SMTP_USER: 'user-without-password' },
    { JWT_SECRET: '' },
    { JWT_SECRET: 'short' },
    { REDIS_PORT: 'bad' },
    { MONGODB_URI: 'https://example.com' },
    { RATE_SIGNIN_LIMIT: '0' },
    { FRONTEND_URL: 'http://localhost:5173/path' },
    { FRONTEND_URL: 'http://localhost:5173/' },
    { NODE_ENV: 'production', COOKIE_SECURE: 'false' },
    { NODE_ENV: 'production', COOKIE_SECURE: 'true' },
  ])('rejects invalid configuration %o', (overrides) => {
    expect(() => testConfig(overrides)).toThrow(EnvironmentValidationError);
  });
  it('requires an HMAC secret distinct from the signing key', () => {
    expect(() =>
      testConfig({
        JWT_SECRET: 'a'.repeat(32),
        OTP_HMAC_SECRET: 'a'.repeat(32),
      }),
    ).toThrow(EnvironmentValidationError);
  });
  it('accepts secure production settings', () => {
    expect(
      testConfig({
        NODE_ENV: 'production',
        COOKIE_SECURE: 'true',
        FRONTEND_URL: 'https://app.example.com',
        SMTP_REQUIRE_TLS: 'true',
      }).values.COOKIE_SECURE,
    ).toBe(true);
  });
  it('reports field names, not values, and strips unexpected error details', () => {
    let error: unknown;
    try {
      validateEnvironment({ JWT_SECRET: 'private-value' });
    } catch (caught) {
      error = caught;
    }
    const details = safeErrorDetails(error);
    expect(details.reason).toBe('INVALID_ENVIRONMENT');
    expect(details.fields).toEqual(expect.arrayContaining(['JWT_SECRET']));
    expect(JSON.stringify(details)).not.toContain('private-value');
    expect(safeErrorDetails(new Error('password=secret'))).toEqual({
      reason: 'UNEXPECTED_ERROR',
    });
    expect(safeErrorDetails(new StartupDependencyError('mongodb'))).toEqual({
      reason: 'DEPENDENCY_CONNECTION_FAILED',
      dependency: 'mongodb',
    });
    expect(
      safeErrorDetails({ code: 'EADDRINUSE', message: 'private' }),
    ).toEqual({ reason: 'EADDRINUSE' });
  });
});
