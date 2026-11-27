import { cleanMailbox } from './mailpit';
import { ConsoleLogger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getConnectionToken, getModelToken } from '@nestjs/mongoose';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Connection, Model } from 'mongoose';
import { Server } from 'node:http';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import Redis from 'ioredis';
import * as argon2 from 'argon2';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/core/config/configure-app';
import { RedisService } from '../src/core/redis/redis.service';
import { RedisRateLimitStorage } from '../src/core/redis/redis-rate-limit.storage';
import { isErrorCode } from '../src/core/constants/error-codes';
import { ResendLimitService } from '../src/features/auth/resend-limit.service';
import { MailService } from '../src/core/mail/mail.service';
import { User, USER_MODEL } from '../src/features/auth/user.model';
import {
  AuthSessionService,
  AUTH_COOKIE,
} from '../src/features/auth/auth-session.service';

const suiteId = randomUUID();
const origin = 'http://localhost:5173';
const signup = {
  name: 'Example User',
  email: `example-${suiteId}@example.test`,
  password: 'Password1!',
};
const error = (code: string) => ({ errors: [{ code }] });

describe('Core/auth regressions with real MongoDB, Redis and SMTP', () => {
  let app: NestExpressApplication;
  let server: Server;
  let connection: Connection;
  let redis: RedisService;
  let users: Model<User>;
  const revokedKeys: string[] = [];

  beforeAll(async () => {
    const probe = new Redis({
      host: '127.0.0.1',
      port: 6379,
      db: 15,
      connectTimeout: 3000,
      maxRetriesPerRequest: 0,
      retryStrategy: () => null,
    });
    try {
      expect(await probe.ping()).toBe('PONG');
      // Refuse to clean a Redis database containing someone else's data.
      if ((await probe.dbsize()) !== 0)
        throw new Error(
          'Integration tests require an empty reserved Redis DB 15',
        );
    } finally {
      probe.disconnect();
    }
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
    users = app.get<Model<User>>(getModelToken(USER_MODEL));
    redis = app.get(RedisService);
  });
  beforeEach(async () => {
    // Only suite-owned rate keys in reserved DB 15; never FLUSHDB/FLUSHALL.
    const keys = await redis.client.keys('*');
    if (keys.length) await redis.client.del(...keys);
  });
  afterAll(async () => {
    if (!app) return;
    if (redis.client.status === 'end') await redis.client.connect();
    const keys = [...(await redis.client.keys('*'))];
    await cleanMailbox([signup.email, `race-${suiteId}@example.test`]);
    if (keys.length || revokedKeys.length)
      await redis.client.del(...keys, ...revokedKeys);
    if (connection.name.startsWith('full_stack_auth_test_'))
      await connection.dropDatabase();
    await app.close();
  });

  it('pings real dependencies and builds the email unique index', async () => {
    await request(server).get('/health/ready').expect(200, { status: 'ok' });
    expect(await redis.client.ping()).toBe('PONG');
    if (!connection.db) throw new Error('Missing connected MongoDB database');
    const ping: unknown = await connection.db.command({ ping: 1 });
    expect(ping).toMatchObject({ ok: 1 });
    const indexes = await users.collection.indexes();
    expect(indexes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ key: { email: 1 }, unique: true }),
      ]),
    );
    expect(
      indexes.some((index) => index.expireAfterSeconds !== undefined),
    ).toBe(false);
  });
  it('persists normalized, unverified signup without returning secrets or a cookie', async () => {
    const response = await request(server)
      .post('/auth/signup')
      .set('Origin', origin)
      .send({
        ...signup,
        name: '  Example User  ',
        email: `  ${signup.email.toUpperCase()} `,
      })
      .expect(201);
    const body: unknown = response.body;
    const expectedId: unknown = expect.any(String);
    expect(body).toEqual({
      data: { id: expectedId, name: signup.name, email: signup.email },
    });
    expect(response.headers).not.toHaveProperty('set-cookie');
    expect(response.headers['access-control-allow-origin']).toBe(origin);
    expect(response.headers['access-control-allow-credentials']).toBe('true');
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    const hidden = await users.findOne({ email: signup.email }).lean().exec();
    expect(hidden?.passwordHash).toBeUndefined();
    expect(hidden?.isEmailVerified).toBe(false);
    const stored = await users
      .findOne({ email: signup.email })
      .select('+passwordHash')
      .exec();
    if (!stored) throw new Error('Signup was not persisted');
    expect(stored.passwordHash).toMatch(/^\$argon2id\$/);
    expect(await argon2.verify(stored.passwordHash, signup.password)).toBe(
      true,
    );
  });
  it('handles real concurrent duplicate email writes', async () => {
    const input = { ...signup, email: `race-${suiteId}@example.test` };
    const stages: string[] = [];
    const limits = app.get(ResendLimitService);
    const mail = app.get(MailService);
    const startCooldown = limits.startInitialCooldown.bind(limits);
    const sendMail = mail.sendVerification.bind(mail);
    const cooldownSpy = jest
      .spyOn(limits, 'startInitialCooldown')
      .mockImplementation(async (email) => {
        try {
          await startCooldown(email);
          stages.push('cooldown_ok');
        } catch (error: unknown) {
          stages.push('cooldown_failed');
          throw error;
        }
      });
    const mailSpy = jest
      .spyOn(mail, 'sendVerification')
      .mockImplementation(async (email, code) => {
        try {
          await sendMail(email, code);
          stages.push('smtp_ok');
        } catch (error: unknown) {
          stages.push('smtp_failed');
          throw error;
        }
      });
    const results = await (async () => {
      try {
        return await Promise.all([
          request(server)
            .post('/auth/signup')
            .set('Origin', origin)
            .send(input),
          request(server)
            .post('/auth/signup')
            .set('Origin', origin)
            .send(input),
        ]);
      } finally {
        cooldownSpy.mockRestore();
        mailSpy.mockRestore();
      }
    })();
    const outcomes = results
      .map((result) => {
        const body: unknown = result.body;
        const errors =
          body && typeof body === 'object' && 'errors' in body
            ? body.errors
            : undefined;
        const first: unknown = Array.isArray(errors) ? errors[0] : undefined;
        const code =
          first &&
          typeof first === 'object' &&
          'code' in first &&
          isErrorCode(first.code)
            ? first.code
            : undefined;
        return { status: result.status, code };
      })
      .sort((left, right) => left.status - right.status);
    if (outcomes[0]?.status !== 201 || outcomes[1]?.status !== 409)
      throw new Error(
        `Safe signup diagnostics: ${JSON.stringify({ outcomes, stages })}`,
      );
    expect(outcomes).toEqual([
      { status: 201, code: undefined },
      { status: 409, code: 'EMAIL_ALREADY_EXISTS' },
    ]);
    expect(await users.countDocuments({ email: input.email })).toBe(1);
    const duplicate = results.find((result) => result.status === 409);
    const body: unknown = duplicate?.body;
    expect(body).toEqual({
      errors: [{ code: 'EMAIL_ALREADY_EXISTS', field: 'email' }],
    });
  });
  it('distinguishes unverified credentials from invalid credentials without issuing a session', async () => {
    const unverified = await request(server)
      .post('/auth/signin')
      .set('Origin', origin)
      .send({ email: signup.email, password: signup.password })
      .expect(403, error('EMAIL_NOT_VERIFIED'));
    expect(unverified.headers).not.toHaveProperty('set-cookie');
    await request(server)
      .post('/auth/signin')
      .set('Origin', origin)
      .send({ email: signup.email, password: 'wrong' })
      .expect(401, error('INVALID_CREDENTIALS'));
    await request(server)
      .post('/auth/signin')
      .set('Origin', origin)
      .send({ email: 'missing@example.com', password: 'wrong' })
      .expect(401, error('INVALID_CREDENTIALS'));
  });
  it('validates all fields, rejects extras and sanitizes parser/404 errors', async () => {
    const invalid = await request(server)
      .post('/auth/signup')
      .set('Origin', origin)
      .send({ name: '', email: 'bad', password: 'private' })
      .expect(400);
    const body: unknown = invalid.body;
    expect(body).toHaveProperty(
      'errors',
      expect.arrayContaining([
        { code: 'FIELD_REQUIRED', field: 'name' },
        { code: 'INVALID_EMAIL', field: 'email' },
        { code: 'PASSWORD_TOO_SHORT', field: 'password' },
      ]),
    );
    expect(JSON.stringify(body)).not.toContain('private');
    await request(server)
      .post('/auth/signup')
      .set('Origin', origin)
      .send({ ...signup, isEmailVerified: true })
      .expect(400);
    await request(server)
      .post('/auth/signup')
      .set('Origin', origin)
      .set('Content-Type', 'application/json')
      .send('{"password":"private"')
      .expect(400, error('BAD_REQUEST'));
    await request(server)
      .post('/auth/signup')
      .set('Origin', origin)
      .send({ name: 'x'.repeat(17000) })
      .expect(413, error('PAYLOAD_TOO_LARGE'));
    await request(server).get('/not-a-route').expect(404, error('NOT_FOUND'));
  });
  it('rejects missing, null and hostile origins and supports allowed preflight', async () => {
    for (const path of ['signup', 'signin', 'logout']) {
      await request(server)
        .post(`/auth/${path}`)
        .send({})
        .expect(403, error('ORIGIN_REJECTED'));
      await request(server)
        .post(`/auth/${path}`)
        .set('Origin', 'https://evil.example')
        .send({})
        .expect(403, error('ORIGIN_REJECTED'));
    }
    await request(server)
      .post('/auth/signup')
      .set('Origin', 'null')
      .send({})
      .expect(403, error('ORIGIN_REJECTED'));
    await request(server)
      .get('/auth/me')
      .set('Origin', 'https://evil.example')
      .expect(403, error('ORIGIN_REJECTED'));
    await request(server)
      .options('/auth/signup')
      .set('Origin', origin)
      .set('Access-Control-Request-Method', 'POST')
      .expect(204);
    await request(server)
      .options('/auth/signup')
      .set('Origin', 'https://evil.example')
      .expect(403);
  });
  it('rejects anonymous me/logout and ignores Authorization bearer input', async () => {
    await request(server).get('/auth/me').expect(401, error('INVALID_SESSION'));
    await request(server)
      .get('/auth/me')
      .set('Authorization', 'Bearer anything')
      .expect(401, error('INVALID_SESSION'));
    await request(server)
      .post('/auth/logout')
      .set('Origin', origin)
      .expect(401, error('INVALID_SESSION'));
  });
  it('enforces signup IP limits despite forged forwarded headers', async () => {
    for (let index = 0; index < 5; index++) {
      await request(server)
        .post('/auth/signup')
        .set('Origin', origin)
        .set('X-Forwarded-For', `192.0.2.${index + 1}`)
        .send({})
        .expect(400);
    }
    const limited = await request(server)
      .post('/auth/signup')
      .set('Origin', origin)
      .set('X-Forwarded-For', '198.51.100.1')
      .send({})
      .expect(429, error('RATE_LIMITED'));
    expect(Number(limited.headers['retry-after'])).toBeGreaterThan(0);
  });
  it('enforces independent signin IP and normalized account limits', async () => {
    for (let index = 0; index < 3; index++) {
      await request(server)
        .post('/auth/signin')
        .set('Origin', origin)
        .send({ email: 'limit@example.com', password: 'wrong' })
        .expect(401);
    }
    await request(server)
      .post('/auth/signin')
      .set('Origin', origin)
      .send({ email: ' LIMIT@EXAMPLE.COM ', password: 'wrong' })
      .expect(429, error('RATE_LIMITED'))
      .expect('Retry-After', /^[1-9][0-9]*$/);
    await request(server)
      .post('/auth/signin')
      .set('Origin', origin)
      .send({ email: 'other@example.com', password: 'wrong' })
      .expect(401);
    await request(server)
      .post('/auth/signin')
      .set('Origin', origin)
      .send({ email: 'another@example.com', password: 'wrong' })
      .expect(429, error('RATE_LIMITED'));
  });
  it('shares the global IP budget across protected routes', async () => {
    for (let index = 0; index < 99; index++)
      await request(server).get('/auth/me').expect(401);
    await request(server)
      .post('/auth/logout')
      .set('Origin', origin)
      .expect(401);
    await request(server).get('/auth/me').expect(429, error('RATE_LIMITED'));
  });
  it('atomically limits parallel requests and expires counters/blocks in real Redis', async () => {
    const storage = app.get(RedisRateLimitStorage);
    const key = randomUUID();
    const results = await Promise.all(
      Array.from({ length: 10 }, () =>
        storage.increment(key, 200, 3, 200, 'test'),
      ),
    );
    expect(results.filter((result) => !result.isBlocked)).toHaveLength(3);
    await new Promise((resolve) => setTimeout(resolve, 250));
    expect((await storage.increment(key, 200, 3, 200, 'test')).isBlocked).toBe(
      false,
    );
  });
  it('revokes a signed session with real TTL and rejects replay (session primitive only)', async () => {
    const sessions = app.get(AuthSessionService);
    const token = await sessions.issue('0123456789abcdef01234567');
    const header = `${AUTH_COOKIE}=${token}`;
    const claims = await sessions.authenticate(header);
    revokedKeys.push(`auth:revoked:${claims.jti}`);
    await sessions.revoke(claims);
    expect(
      await redis.client.ttl(`auth:revoked:${claims.jti}`),
    ).toBeGreaterThan(0);
    expect(
      await redis.client.ttl(`auth:revoked:${claims.jti}`),
    ).toBeLessThanOrEqual(claims.exp - Math.floor(Date.now() / 1000));
    await expect(sessions.authenticate(header)).rejects.toMatchObject({
      status: 401,
    });
    await request(server)
      .get('/auth/me')
      .set('Cookie', header)
      .expect(401, error('INVALID_SESSION'));
  });
  it('fails closed with the real Redis client disconnected, including logout writes', async () => {
    redis.client.disconnect();
    try {
      await request(server)
        .get('/health/ready')
        .expect(503, error('DEPENDENCY_UNAVAILABLE'));
      await request(server)
        .get('/auth/me')
        .expect(503, error('DEPENDENCY_UNAVAILABLE'));
      await request(server)
        .post('/auth/signup')
        .set('Origin', origin)
        .send(signup)
        .expect(503, error('DEPENDENCY_UNAVAILABLE'));
      await expect(
        redis.revoke(randomUUID(), Math.floor(Date.now() / 1000) + 60),
      ).rejects.toMatchObject({ status: 503 });
    } finally {
      await redis.client.connect();
    }
  });
  it('fails closed when the real MongoDB connection is closed', async () => {
    const uri = process.env.MONGODB_URI;
    if (!uri) throw new Error('Missing test MongoDB URI');
    await connection.close();
    try {
      await request(server)
        .get('/health/ready')
        .expect(503, error('DEPENDENCY_UNAVAILABLE'));
      await request(server)
        .post('/auth/signup')
        .set('Origin', origin)
        .send({ ...signup, email: 'offline@example.com' })
        .expect(503, error('DEPENDENCY_UNAVAILABLE'));
    } finally {
      await connection.openUri(uri, { serverSelectionTimeoutMS: 3000 });
    }
  });
});
