import { randomBytes } from 'node:crypto';
import { AppConfig } from '../src/core/config/config.module';
import { validateEnvironment } from '../src/core/config/environment';

export function testConfig(overrides: NodeJS.ProcessEnv = {}): AppConfig {
  return {
    values: validateEnvironment({
      NODE_ENV: 'test',
      MONGODB_URI: 'mongodb://127.0.0.1:27017/auth_unit_test',
      REDIS_HOST: '127.0.0.1',
      JWT_SECRET: randomBytes(32).toString('hex'),
      OTP_HMAC_SECRET: randomBytes(32).toString('hex'),
      SMTP_HOST: '127.0.0.1',
      SMTP_PORT: '1025',
      SMTP_FROM: 'no-reply@example.test',
      FRONTEND_URL: 'http://localhost:5173',
      ...overrides,
    }),
  };
}
