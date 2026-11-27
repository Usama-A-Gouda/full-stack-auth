import { Test } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { ServiceUnavailableException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Types } from 'mongoose';
import { AuthSessionService, AUTH_COOKIE } from './auth-session.service';
import { AppConfig } from '../../core/config/config.module';
import { RedisService } from '../../core/redis/redis.service';
import { testConfig } from '../../../test/test-config';

const config = testConfig();
const jwt = new JwtService();
const sub = new Types.ObjectId().toHexString();
const cookie = (token: string) => `${AUTH_COOKIE}=${token}`;
describe('JWT sessions', () => {
  let sessions: AuthSessionService;
  const redis = { isRevoked: jest.fn(), revoke: jest.fn() };
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      providers: [
        AuthSessionService,
        { provide: JwtService, useValue: jwt },
        { provide: AppConfig, useValue: config },
        { provide: RedisService, useValue: redis },
      ],
    }).compile();
    sessions = module.get(AuthSessionService);
  });
  beforeEach(() => {
    jest.clearAllMocks();
    redis.isRevoked.mockResolvedValue(false);
  });
  it('signs bounded HS256 sessions with unique jti and checks Redis', async () => {
    const first = await sessions.authenticate(
      cookie(await sessions.issue(sub)),
    );
    const second = await sessions.authenticate(
      cookie(await sessions.issue(sub)),
    );
    expect(first.sub).toBe(sub);
    expect(first.exp - first.iat).toBe(config.values.JWT_EXPIRES_IN);
    expect(first.jti).not.toBe(second.jti);
    expect(redis.isRevoked).toHaveBeenCalledWith(first.jti);
  });
  it.each([
    undefined,
    '',
    'auth_session=bad',
    'auth_session=a; auth_session=b',
    'auth_session=%FF',
  ])('rejects missing/malformed cookies %s', async (header) => {
    await expect(sessions.authenticate(header)).rejects.toMatchObject({
      status: 401,
    });
  });
  it('rejects wrong signatures, algorithms, expired sessions and incomplete claims', async () => {
    const payload = { sub, jti: randomUUID() };
    const invalid = [
      jwt.sign(payload, { secret: 'wrong-key', expiresIn: 60 }),
      jwt.sign(payload, {
        secret: config.values.JWT_SECRET,
        algorithm: 'HS512',
        expiresIn: 60,
      }),
      jwt.sign(payload, { secret: config.values.JWT_SECRET, expiresIn: -1 }),
      jwt.sign({ sub }, { secret: config.values.JWT_SECRET, expiresIn: 60 }),
      jwt.sign(payload, { secret: config.values.JWT_SECRET }),
    ];
    for (const token of invalid)
      await expect(sessions.authenticate(cookie(token))).rejects.toMatchObject({
        status: 401,
      });
    expect(redis.isRevoked).not.toHaveBeenCalled();
  });
  it('rejects replay and preserves Redis failure semantics', async () => {
    const token = await sessions.issue(sub);
    redis.isRevoked.mockResolvedValueOnce(true);
    await expect(sessions.authenticate(cookie(token))).rejects.toMatchObject({
      status: 401,
    });
    redis.isRevoked.mockRejectedValueOnce(new ServiceUnavailableException());
    await expect(sessions.authenticate(cookie(token))).rejects.toMatchObject({
      status: 503,
    });
  });
  it('uses host-only HttpOnly strict cookies with session-aligned lifetime', () => {
    expect(sessions.cookieOptions()).toEqual({
      httpOnly: true,
      secure: false,
      sameSite: 'strict',
      path: '/',
    });
    expect(sessions.cookieMaxAge()).toBe(config.values.JWT_EXPIRES_IN * 1000);
    config.values.COOKIE_SECURE = true;
    expect(sessions.cookieOptions().secure).toBe(true);
    config.values.COOKIE_SECURE = false;
  });
});
