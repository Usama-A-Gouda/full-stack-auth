import { EmailVerificationService } from './email-verification.service';
import { Test } from '@nestjs/testing';
import { getConnectionToken, getModelToken } from '@nestjs/mongoose';
import { ServiceUnavailableException } from '@nestjs/common';
import { Types, STATES } from 'mongoose';
import * as argon2 from 'argon2';
import { AuthService } from './auth.service';
import { AuthSessionService } from './auth-session.service';
import { RedisRateLimitStorage } from '../../core/redis/redis-rate-limit.storage';
import { AppConfig } from '../../core/config/config.module';
import { testConfig } from '../../../test/test-config';
import { USER_MODEL, User } from './user.model';

const input = {
  name: 'Example User',
  email: 'user@example.com',
  password: 'Password1!',
};
const claims = {
  sub: new Types.ObjectId().toHexString(),
  jti: 'test-session',
  iat: 10,
  exp: 20,
};
describe('AuthService', () => {
  let auth: AuthService;
  let fixture: User;
  let found: User | null;
  const connection = { readyState: STATES.connected };
  const users = {
    init: jest.fn(() => Promise.resolve(undefined)),
    create: jest.fn<
      Promise<User>,
      [Pick<User, 'name' | 'email' | 'passwordHash'>]
    >(),
    findOne: jest.fn(() => ({
      select: () => ({ exec: () => Promise.resolve(found) }),
    })),
    findById: jest.fn(() => ({ exec: () => Promise.resolve(found) })),
  };
  const sessions = {
    issue: jest.fn(() => Promise.resolve('internal-token')),
    revoke: jest.fn<Promise<void>, [unknown]>(),
  };
  const limits = { increment: jest.fn() };
  beforeAll(async () => {
    fixture = {
      _id: new Types.ObjectId(),
      name: input.name,
      email: input.email,
      passwordHash: await argon2.hash(input.password, {
        type: argon2.argon2id,
        memoryCost: 19456,
        timeCost: 2,
        parallelism: 1,
      }),
      isEmailVerified: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const module = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: getModelToken(USER_MODEL), useValue: users },
        { provide: getConnectionToken(), useValue: connection },
        { provide: AuthSessionService, useValue: sessions },
        { provide: RedisRateLimitStorage, useValue: limits },
        {
          provide: EmailVerificationService,
          useValue: { sendInitial: () => Promise.resolve() },
        },
        { provide: AppConfig, useValue: testConfig() },
      ],
    }).compile();
    auth = module.get(AuthService);
    await auth.onModuleInit();
  });
  beforeEach(() => {
    jest.clearAllMocks();
    found = { ...fixture };
    connection.readyState = STATES.connected;
    users.create.mockResolvedValue(fixture);
    sessions.revoke.mockResolvedValue(undefined);
    limits.increment.mockResolvedValue({ isBlocked: false });
  });
  it('hashes with Argon2id and exposes only the user contract', async () => {
    const result = await auth.signup(input);
    expect(result).toEqual({
      id: fixture._id.toHexString(),
      name: input.name,
      email: input.email,
    });
    const created = users.create.mock.calls[0]?.[0];
    expect(created?.passwordHash).toMatch(/^\$argon2id\$/);
    if (!created) throw new Error('Expected creation');
    expect(await argon2.verify(created.passwordHash, input.password)).toBe(
      true,
    );
    expect(created).not.toHaveProperty('isEmailVerified');
    expect(sessions.issue).not.toHaveBeenCalled();
  });
  it('maps a duplicate-key race to 409', async () => {
    users.create.mockRejectedValueOnce({ code: 11000 });
    await expect(auth.signup(input)).rejects.toMatchObject({
      status: 409,
      response: { errors: [{ code: 'EMAIL_ALREADY_EXISTS', field: 'email' }] },
    });
  });
  it('rejects unverified accounts after verifying the password', async () => {
    await expect(auth.signin(input)).rejects.toMatchObject({
      status: 403,
      response: { errors: [{ code: 'EMAIL_NOT_VERIFIED' }] },
    });
    expect(sessions.issue).not.toHaveBeenCalled();
  });
  it.each(['missing', 'wrong'])(
    'uses the same invalid-credentials response for %s credentials',
    async (kind) => {
      if (kind === 'missing') found = null;
      await expect(
        auth.signin({ email: input.email, password: 'wrong' }),
      ).rejects.toMatchObject({
        status: 401,
        response: { errors: [{ code: 'INVALID_CREDENTIALS' }] },
      });
    },
  );
  it('issues a session only for a verified unit fixture', async () => {
    found = { ...fixture, isEmailVerified: true };
    const result = await auth.signin(input);
    expect(result.token).toBe('internal-token');
    expect(Object.keys(result.user).sort()).toEqual(['email', 'id', 'name']);
    expect(sessions.issue).toHaveBeenCalledWith(fixture._id.toHexString());
  });
  it('enforces an independent account limit before database/password work', async () => {
    limits.increment.mockResolvedValueOnce({
      isBlocked: true,
      timeToBlockExpire: 60,
    });
    await expect(auth.signin(input)).rejects.toMatchObject({ status: 429 });
    expect(users.findOne).not.toHaveBeenCalled();
  });
  it('preserves dependency failures for signin and logout', async () => {
    limits.increment.mockRejectedValueOnce(new ServiceUnavailableException());
    await expect(auth.signin(input)).rejects.toMatchObject({ status: 503 });
    sessions.revoke.mockRejectedValueOnce(new ServiceUnavailableException());
    await expect(auth.logout(claims)).rejects.toMatchObject({ status: 503 });
  });
  it('rejects a disconnected database', async () => {
    connection.readyState = STATES.disconnected;
    await expect(auth.signup(input)).rejects.toMatchObject({ status: 503 });
  });
  it('rejects missing/unverified users for me', async () => {
    await expect(auth.me(claims)).rejects.toMatchObject({ status: 401 });
    found = null;
    await expect(auth.me(claims)).rejects.toMatchObject({ status: 401 });
  });
  it('returns the public user for a verified me unit fixture', async () => {
    found = { ...fixture, isEmailVerified: true };
    expect(await auth.me(claims)).toEqual({
      id: fixture._id.toHexString(),
      name: input.name,
      email: input.email,
    });
  });
});
