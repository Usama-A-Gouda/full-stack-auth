import { randomBytes, randomUUID } from 'node:crypto';

// Isolated local integration resources; never point the suite at the app database.
process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = `mongodb://127.0.0.1:27017/full_stack_auth_test_${randomUUID().replaceAll('-', '')}`;
process.env.REDIS_HOST = '127.0.0.1';
process.env.REDIS_PORT = '6379';
process.env.REDIS_DB = '15';
process.env.JWT_SECRET = randomBytes(32).toString('hex');
process.env.JWT_EXPIRES_IN = '3600';
process.env.COOKIE_SECURE = 'false';
process.env.FRONTEND_URL = 'http://localhost:5173';
process.env.RATE_GLOBAL_LIMIT = '100';
process.env.RATE_GLOBAL_TTL_MS = '60000';
process.env.RATE_SIGNUP_LIMIT = '5';
process.env.RATE_SIGNUP_TTL_MS = '600000';
process.env.RATE_SIGNIN_LIMIT = '5';
process.env.RATE_SIGNIN_TTL_MS = '60000';
process.env.RATE_SIGNIN_ACCOUNT_LIMIT = '3';
process.env.RATE_SIGNIN_ACCOUNT_TTL_MS = '900000';

process.env.OTP_HMAC_SECRET = randomBytes(32).toString('hex');
process.env.OTP_TTL_SECONDS = '300';
process.env.SMTP_HOST = '127.0.0.1';
process.env.SMTP_PORT = '1025';
process.env.SMTP_FROM = 'no-reply@example.test';
process.env.SMTP_SECURE = 'false';
process.env.SMTP_REQUIRE_TLS = 'false';
delete process.env.SMTP_USER;
delete process.env.SMTP_PASS;
process.env.RATE_RESEND_LIMIT = '3';
process.env.RATE_RESEND_TTL_MS = '600000';
process.env.RATE_VERIFY_LIMIT = '10';
process.env.RATE_VERIFY_TTL_MS = '60000';
