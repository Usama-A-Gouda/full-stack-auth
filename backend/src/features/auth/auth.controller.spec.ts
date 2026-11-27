import { EmailVerificationService } from './email-verification.service';
import { Test } from '@nestjs/testing';
import { APP_FILTER } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { ServiceUnavailableException } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Server } from 'node:http';
import request from 'supertest';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AuthSessionService, AUTH_COOKIE } from './auth-session.service';
import { AuthGuard } from './auth.guard';
import { RedisService } from '../../core/redis/redis.service';
import { AppConfig } from '../../core/config/config.module';
import { configureApp } from '../../core/config/configure-app';
import { GlobalExceptionFilter } from '../../core/filters/global-exception.filter';
import { testConfig } from '../../../test/test-config';

const user = {
  id: '0123456789abcdef01234567',
  name: 'Example User',
  email: 'user@example.com',
};
const origin = 'http://localhost:5173';
describe('AuthController isolated HTTP contracts', () => {
  let app: NestExpressApplication;
  let server: Server;
  let sessions: AuthSessionService;
  const config = testConfig({ COOKIE_SECURE: 'true' });
  const auth = {
    signin: jest.fn(() => Promise.resolve({ user, token: 'private-token' })),
    logout: jest.fn<Promise<void>, [unknown]>(),
  };
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        AuthGuard,
        AuthSessionService,
        JwtService,
        { provide: AuthService, useValue: auth },
        {
          provide: EmailVerificationService,
          useValue: { sendInitial: () => Promise.resolve() },
        },
        { provide: AppConfig, useValue: config },
        {
          provide: RedisService,
          useValue: { isRevoked: () => Promise.resolve(false) },
        },
        { provide: APP_FILTER, useClass: GlobalExceptionFilter },
      ],
    }).compile();
    app = module.createNestApplication<NestExpressApplication>({
      logger: false,
      bodyParser: false,
    });
    configureApp(app);
    await app.init();
    server = app.getHttpServer();
    sessions = app.get(AuthSessionService);
  });
  afterAll(async () => {
    await app.close();
  });
  it('returns only user data and sets secure HttpOnly host-only strict cookies', async () => {
    const response = await request(server)
      .post('/auth/signin')
      .set('Origin', origin)
      .send({ email: user.email, password: 'Password1!' })
      .expect(200, { data: user });
    const cookies: unknown = response.headers['set-cookie'];
    expect(cookies).toEqual([
      expect.stringMatching(/^auth_session=private-token;/),
    ]);
    const header = String(cookies);
    for (const attribute of [
      'HttpOnly',
      'Secure',
      'SameSite=Strict',
      'Path=/',
      'Max-Age=3600',
    ])
      expect(header).toContain(attribute);
    expect(header).not.toContain('Domain=');
    expect(JSON.stringify(response.body)).not.toContain('private-token');
  });
  it('clears the cookie with matching attributes only after logout succeeds', async () => {
    auth.logout.mockResolvedValueOnce(undefined);
    const token = await sessions.issue(user.id);
    const response = await request(server)
      .post('/auth/logout')
      .set('Origin', origin)
      .set('Cookie', `${AUTH_COOKIE}=${token}`)
      .expect(204);
    expect(response.text).toBe('');
    const header = String(response.headers['set-cookie']);
    for (const attribute of [
      'auth_session=;',
      'HttpOnly',
      'Secure',
      'SameSite=Strict',
      'Path=/',
      'Expires=Thu, 01 Jan 1970',
    ])
      expect(header).toContain(attribute);
    expect(header).not.toContain('Domain=');
  });
  it('does not clear a cookie or return success when revocation fails', async () => {
    auth.logout.mockRejectedValueOnce(new ServiceUnavailableException());
    const token = await sessions.issue(user.id);
    const response = await request(server)
      .post('/auth/logout')
      .set('Origin', origin)
      .set('Cookie', `${AUTH_COOKIE}=${token}`)
      .expect(503);
    expect(response.headers).not.toHaveProperty('set-cookie');
  });
});
