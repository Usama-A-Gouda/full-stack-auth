import { ConsoleLogger, Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getConnectionToken, getModelToken } from '@nestjs/mongoose';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Connection, Model } from 'mongoose';
import { createHmac, randomUUID } from 'node:crypto';
import { Server } from 'node:http';
import request from 'supertest';
import Redis from 'ioredis';
import { AppModule } from '../src/app.module';
import { isErrorCode } from '../src/core/constants/error-codes';
import { AppConfig } from '../src/core/config/config.module';
import { configureApp } from '../src/core/config/configure-app';
import { RedisService } from '../src/core/redis/redis.service';
import { User, USER_MODEL } from '../src/features/auth/user.model';
import { AUTH_COOKIE } from '../src/features/auth/auth-session.service';
import { capturedMessages, cleanMailbox, latestCode } from './mailpit';

const origin = 'http://localhost:5173';
const password = 'Password1!';
const errorBody = (code: string) => ({ errors: [{ code }] });
const pause = (milliseconds: number) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

describe('Email verification with real MongoDB, Redis and Mailpit', () => {
  let app: NestExpressApplication;
  let server: Server;
  let connection: Connection;
  let redis: RedisService;
  let users: Model<User>;
  const emails = new Set<string>();
  const log = jest
    .spyOn(Logger.prototype, 'log')
    .mockImplementation(() => undefined);
  const warn = jest
    .spyOn(Logger.prototype, 'warn')
    .mockImplementation(() => undefined);
  const email = (): string => {
    const address = `verification-${randomUUID()}@example.test`;
    emails.add(address);
    return address;
  };
  const keys = (address: string): { cooldown: string; resends: string } => {
    const hash = createHmac('sha256', app.get(AppConfig).values.OTP_HMAC_SECRET)
      .update(`account:${address}`)
      .digest('hex');
    const prefix = `auth:verification:${hash}`;
    return {
      cooldown: `${prefix}:cooldown`,
      resends: `${prefix}:resends`,
    };
  };
  async function clearIpLimits(): Promise<void> {
    const rateKeys = (
      await Promise.all(
        ['global', 'signup', 'signin', 'resend', 'verify'].map((name) =>
          redis.client.keys(`*:${name}}:*`),
        ),
      )
    ).flat();
    if (rateKeys.length) await redis.client.del(...rateKeys);
  }
  async function expireCooldown(address: string): Promise<void> {
    // Advance only this isolated test account's real Redis deadline, not application policy.
    await redis.client.pexpire(keys(address).cooldown, 1);
    await pause(10);
  }
  const signup = (address: string, target: Server = server) =>
    request(target)
      .post('/auth/signup')
      .set('Origin', origin)
      .send({ name: 'Example User', email: address, password });
  const verify = (address: string, otp: string) =>
    request(server)
      .post('/auth/verify-email')
      .set('Origin', origin)
      .send({ email: address, otp });
  const resend = (address: string, target: Server = server) =>
    request(target)
      .post('/auth/resend-verification')
      .set('Origin', origin)
      .send({ email: address });
  function unexpectedOutcome(
    response: { status: number; body: unknown },
    stage: string,
  ): Error {
    const body = response.body;
    const first: unknown =
      body &&
      typeof body === 'object' &&
      'errors' in body &&
      Array.isArray(body.errors)
        ? body.errors[0]
        : undefined;
    const code: unknown =
      first && typeof first === 'object' && 'code' in first
        ? first.code
        : undefined;
    const smtpFailed = warn.mock.calls.some((call) =>
      JSON.stringify(call).includes('verification_email_delivery_failed'),
    );
    return new Error(
      `Safe auth diagnostics: ${JSON.stringify({ stage, status: response.status, code: isErrorCode(code) ? code : 'UNKNOWN', smtpFailed, redisStatus: redis.client.status, mongoState: connection.readyState })}`,
    );
  }

  async function smtpFailureApp(): Promise<NestExpressApplication> {
    const config = app.get(AppConfig);
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(AppConfig)
      .useValue({ values: { ...config.values, SMTP_PORT: 1 } })
      .setLogger(new ConsoleLogger({ logLevels: [] }))
      .compile();
    const failed = module.createNestApplication<NestExpressApplication>({
      bodyParser: false,
      logger: false,
    });
    configureApp(failed);
    await failed.init();
    return failed;
  }
  beforeAll(async () => {
    const probe = new Redis({
      host: '127.0.0.1',
      port: 6379,
      db: 15,
      maxRetriesPerRequest: 0,
      retryStrategy: () => null,
    });
    try {
      if ((await probe.dbsize()) !== 0)
        throw new Error('Integration tests require empty reserved Redis DB 15');
    } finally {
      probe.disconnect();
    }
    const ready = await fetch('http://127.0.0.1:8025/readyz', {
      signal: AbortSignal.timeout(3000),
    });
    expect(ready.ok).toBe(true);
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .setLogger(new ConsoleLogger({ logLevels: [] }))
      .compile();
    app = module.createNestApplication<NestExpressApplication>({
      bodyParser: false,
      logger: false,
    });
    configureApp(app);
    await app.init();
    server = app.getHttpServer();
    connection = app.get<Connection>(getConnectionToken());
    redis = app.get(RedisService);
    users = app.get<Model<User>>(getModelToken(USER_MODEL));
  });
  beforeEach(async () => {
    await clearIpLimits();
    log.mockClear();
    warn.mockClear();
  });
  afterAll(async () => {
    try {
      if (!app) return;
      await cleanMailbox(emails);
      const owned = [...(await redis.client.keys('*'))];
      if (owned.length) await redis.client.del(...owned);
      if (connection.name.startsWith('full_stack_auth_test_'))
        await connection.dropDatabase();
      await app.close();
    } finally {
      log.mockRestore();
      warn.mockRestore();
    }
  });

  it('completes signup → mail → verification → signin → me → logout → rejected replay', async () => {
    const address = email();
    const created = await signup(address);
    if (created.status !== 201)
      throw unexpectedOutcome(created, 'initial_signup');
    expect(created.headers).not.toHaveProperty('set-cookie');
    const code = await latestCode(address);
    expect(/^[0-9]{6}$/.test(code)).toBe(true);
    const state = await users
      .findOne({ email: address })
      .select('+otpDigest')
      .exec();
    expect(state).not.toBeNull();
    expect(
      (await users.findOne({ email: address }).exec())?.otpDigest,
    ).toBeUndefined();
    const digest = createHmac(
      'sha256',
      app.get(AppConfig).values.OTP_HMAC_SECRET,
    )
      .update(`${address}\0${code}`)
      .digest('hex');
    expect(state?.otpDigest).toBe(digest);
    expect(state?.otpDigest).not.toBe(code);
    expect(state?.otpAttempts).toBe(0);
    expect(state?.otpExpiresAt?.getTime()).toBeGreaterThan(Date.now() + 290000);
    await request(server)
      .post('/auth/signin')
      .set('Origin', origin)
      .send({ email: address, password })
      .expect(403, errorBody('EMAIL_NOT_VERIFIED'));
    const verified = await verify(address, code).expect(204);
    expect(verified.headers).not.toHaveProperty('set-cookie');
    expect(verified.text).toBe('');
    const consumed = await users
      .findOne({ email: address })
      .select('+otpDigest')
      .exec();
    expect(consumed?.otpDigest).toBeUndefined();
    expect(consumed?.otpAttempts).toBeUndefined();
    expect(consumed?.otpExpiresAt).toBeUndefined();
    expect(
      (await users.findOne({ email: address }).exec())?.isEmailVerified,
    ).toBe(true);
    const signedIn = await request(server)
      .post('/auth/signin')
      .set('Origin', origin)
      .send({ email: address, password })
      .expect(200);
    const cookies: unknown = signedIn.headers['set-cookie'];
    if (!Array.isArray(cookies) || typeof cookies[0] !== 'string')
      throw new Error('Session cookie missing');
    const cookie = cookies[0].split(';')[0];
    expect(cookie.startsWith(`${AUTH_COOKIE}=`)).toBe(true);
    const me = await request(server)
      .get('/auth/me')
      .set('Cookie', cookie)
      .expect(200);
    const publicUser: unknown = created.body;
    expect(me.body).toEqual(publicUser);
    expect(signedIn.body).toEqual(publicUser);
    await request(server)
      .post('/auth/logout')
      .set('Origin', origin)
      .set('Cookie', cookie)
      .expect(204);
    await request(server)
      .get('/auth/me')
      .set('Cookie', cookie)
      .expect(401, errorBody('INVALID_SESSION'));
    await verify(address, code).expect(
      400,
      errorBody('OTP_INVALID_OR_EXPIRED'),
    );
    for (const event of [
      'auth_account_created',
      'auth_signup_succeeded',
      'auth_email_verified',
      'auth_signin_succeeded',
      'auth_logout_succeeded',
    ]) {
      expect(log).toHaveBeenCalledWith({ event });
    }
    // Auth event payloads are static categories/status only, not account/session data.
    for (const call of [...log.mock.calls, ...warn.mock.calls]) {
      const record: unknown = call[0];
      if (
        record &&
        typeof record === 'object' &&
        'event' in record &&
        typeof record.event === 'string' &&
        record.event.startsWith('auth_')
      ) {
        expect(
          Object.keys(record).every((key) => ['event', 'status'].includes(key)),
        ).toBe(true);
      }
    }
    expect(
      JSON.stringify([...log.mock.calls, ...warn.mock.calls]).includes(address),
    ).toBe(false);
    expect(
      JSON.stringify([...log.mock.calls, ...warn.mock.calls]).includes(
        password,
      ),
    ).toBe(false);
  });
  it('expires the code in real Redis and does not verify the user', async () => {
    const address = email();
    await signup(address).expect(201);
    const code = await latestCode(address);
    await users.updateOne(
      { email: address },
      { $set: { otpExpiresAt: new Date(Date.now() - 1000) } },
    );
    await verify(address, code).expect(
      400,
      errorBody('OTP_INVALID_OR_EXPIRED'),
    );
    expect(
      (await users.findOne({ email: address }).exec())?.isEmailVerified,
    ).toBe(false);
  });
  it('atomically counts five wrong attempts and rejects even the correct code after lockout', async () => {
    const address = email();
    await signup(address).expect(201);
    const code = await latestCode(address);
    const wrong = `${code.slice(0, 5)}${(Number(code[5]) + 1) % 10}`;
    const results = await Promise.all(
      Array.from({ length: 5 }, () => verify(address, wrong)),
    );
    expect(results.every((result) => result.status === 400)).toBe(true);
    expect((await users.findOne({ email: address }).exec())?.otpAttempts).toBe(
      5,
    );
    await verify(address, code).expect(400, errorBody('OTP_ATTEMPTS_EXCEEDED'));
    expect(
      (await users.findOne({ email: address }).exec())?.isEmailVerified,
    ).toBe(false);
  });
  it('consumes a valid OTP once under concurrent requests', async () => {
    const address = email();
    await signup(address).expect(201);
    const code = await latestCode(address);
    const results = await Promise.all([
      verify(address, code),
      verify(address, code),
    ]);
    expect(results.map((result) => result.status).sort()).toEqual([204, 400]);
    expect(
      (await users.findOne({ email: address }).select('+otpDigest').exec())
        ?.otpDigest,
    ).toBeUndefined();
  });
  it('enforces cooldown, allows one concurrent resend and invalidates the old code', async () => {
    const address = email();
    await signup(address).expect(201);
    const oldCode = await latestCode(address);
    const limited = await resend(address).expect(
      429,
      errorBody('RATE_LIMITED'),
    );
    expect(Number(limited.headers['retry-after'])).toBeGreaterThan(0);
    expect(Number(limited.headers['retry-after'])).toBeLessThanOrEqual(60);
    await expireCooldown(address);
    const concurrent = await Promise.all([resend(address), resend(address)]);
    expect(concurrent.map((result) => result.status).sort()).toEqual([
      204, 429,
    ]);
    const newCode = await latestCode(address);
    expect(newCode !== oldCode).toBe(true);
    expect((await capturedMessages(address)).length).toBe(2);
    await verify(address, oldCode).expect(
      400,
      errorBody('OTP_INVALID_OR_EXPIRED'),
    );
    await verify(address, newCode).expect(204);
  });
  it('enforces three account resends per ten minutes independently from IP limits', async () => {
    const address = email();
    await signup(address).expect(201);
    for (let index = 0; index < 3; index++) {
      await expireCooldown(address);
      const result = await resend(address);
      if (result.status !== 204)
        throw unexpectedOutcome(result, `quota_resend_${index}`);
    }
    expect(await redis.client.get(keys(address).resends)).toBe('3');
    expect(await redis.client.pttl(keys(address).resends)).toBeGreaterThan(
      590000,
    );
    await expireCooldown(address);
    await clearIpLimits(); // Keep the account budget; isolate it from the already-tested IP budget.
    await resend(address)
      .expect(429, errorBody('RATE_LIMITED'))
      .expect('Retry-After', /^[1-9][0-9]*$/);
    const limitedAgain = await resend(address).expect(429);
    expect(Number(limitedAgain.headers['retry-after'])).toBeGreaterThan(60);
    expect((await capturedMessages(address)).length).toBe(4);
  });
  it('applies resend IP limits across different accounts', async () => {
    for (let index = 0; index < 3; index++) await resend(email()).expect(204);
    await resend(email())
      .expect(429, errorBody('RATE_LIMITED'))
      .expect('Retry-After', /^[1-9][0-9]*$/);
  });
  it('keeps generic resend responses and account cooldowns for missing and verified accounts', async () => {
    const verifiedAddress = email();
    const missing = email();
    await signup(verifiedAddress).expect(201);
    await verify(verifiedAddress, await latestCode(verifiedAddress)).expect(
      204,
    );
    await expireCooldown(verifiedAddress);
    await resend(verifiedAddress).expect(204);
    await resend(missing).expect(204);
    expect((await capturedMessages(verifiedAddress)).length).toBe(1);
    expect((await capturedMessages(missing)).length).toBe(0);
    await clearIpLimits();
    await resend(missing)
      .expect(429)
      .expect('Retry-After', /^[1-9][0-9]*$/);
    await resend(verifiedAddress)
      .expect(429)
      .expect('Retry-After', /^[1-9][0-9]*$/);
  });
  it('checks exact OTP shape, unknown fields, origin policy and verification IP limits', async () => {
    const address = email();
    await verify(address, '12345').expect(400, {
      errors: [{ code: 'OTP_FORMAT_INVALID', field: 'otp' }],
    });
    await request(server)
      .post('/auth/verify-email')
      .set('Origin', origin)
      .send({ email: address, otp: 123456 })
      .expect(400, { errors: [{ code: 'INVALID_TYPE', field: 'otp' }] });
    await request(server)
      .post('/auth/resend-verification')
      .set('Origin', origin)
      .send({ email: address, attackerField: 'secret' })
      .expect(400, { errors: [{ code: 'UNKNOWN_FIELD' }] });
    for (const route of ['verify-email', 'resend-verification'])
      await request(server)
        .post(`/auth/${route}`)
        .send({})
        .expect(403, errorBody('ORIGIN_REJECTED'));
    await clearIpLimits();
    for (let index = 0; index < 10; index++)
      await verify(address, '000000').expect(400);
    await verify(address, '000000')
      .expect(429, errorBody('RATE_LIMITED'))
      .expect('Retry-After', /^[1-9][0-9]*$/);
  });
  it('recovers from a real SMTP connection failure during signup through resend', async () => {
    const failed = await smtpFailureApp();
    const address = email();
    try {
      await signup(address, failed.getHttpServer()).expect(
        503,
        errorBody('EMAIL_DELIVERY_FAILED'),
      );
      expect(
        (await users.findOne({ email: address }).exec())?.isEmailVerified,
      ).toBe(false);
      expect(
        (await users.findOne({ email: address }).select('+otpDigest').exec())
          ?.otpDigest,
      ).toBeUndefined();
      expect((await capturedMessages(address)).length).toBe(0);
    } finally {
      await failed.close();
    }
    await expireCooldown(address);
    await resend(address).expect(204);
    await verify(address, await latestCode(address)).expect(204);
    await request(server)
      .post('/auth/signin')
      .set('Origin', origin)
      .send({ email: address, password })
      .expect(200);
  });
  it('invalidates old/new codes on resend SMTP failure while preserving safe recovery', async () => {
    const address = email();
    await signup(address).expect(201);
    const oldCode = await latestCode(address);
    await expireCooldown(address);
    const failed = await smtpFailureApp();
    try {
      await resend(address, failed.getHttpServer()).expect(
        503,
        errorBody('EMAIL_DELIVERY_FAILED'),
      );
    } finally {
      await failed.close();
    }
    expect(
      (await users.findOne({ email: address }).select('+otpDigest').exec())
        ?.otpDigest,
    ).toBeUndefined();
    await verify(address, oldCode).expect(
      400,
      errorBody('OTP_INVALID_OR_EXPIRED'),
    );
    await expireCooldown(address);
    await resend(address).expect(204);
    await verify(address, await latestCode(address)).expect(204);
  });
  it('preserves the code when MongoDB is unavailable before verification', async () => {
    const address = email();
    await signup(address).expect(201);
    const code = await latestCode(address);
    await connection.close();
    try {
      await verify(address, code).expect(
        503,
        errorBody('DEPENDENCY_UNAVAILABLE'),
      );
    } finally {
      await connection.openUri(app.get(AppConfig).values.MONGODB_URI, {
        serverSelectionTimeoutMS: 3000,
      });
    }
    expect(
      (await users.findOne({ email: address }).select('+otpDigest').exec())
        ?.otpDigest,
    ).toBeTruthy();
    expect(
      (await users.findOne({ email: address }).exec())?.isEmailVerified,
    ).toBe(false);
    await verify(address, code).expect(204);
  });

  it('allows signup after a missing-account resend reserved a cooldown', async () => {
    const address = email();
    await resend(address).expect(204);
    await signup(address).expect(201);
    await verify(address, await latestCode(address)).expect(204);
  });
});
