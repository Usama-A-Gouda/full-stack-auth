import { Controller, Get, HttpException, Logger, Param } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Server } from 'node:http';
import request from 'supertest';
import { ApiException, RateLimitException } from './api.exception';
import { AppConfig } from '../config/config.module';
import { configureApp } from '../config/configure-app';
import { testConfig } from '../../../test/test-config';
import { GlobalExceptionFilter } from './global-exception.filter';

@Controller()
class FailureController {
  @Get('http/:status')
  http(@Param('status') status: string): never {
    throw new HttpException('private internal message', Number(status));
  }
  @Get('unknown')
  unknown(): never {
    throw new Error('mongodb://user:private@host/database');
  }
  @Get('database')
  database(): never {
    const error = new Error('secret database details');
    error.name = 'MongoNetworkError';
    throw error;
  }
  @Get('trusted')
  trusted(): never {
    throw new ApiException(400, [
      { code: 'FIELD_REQUIRED', field: 'displayName' },
    ]);
  }
  @Get('rate')
  rate(): never {
    throw new RateLimitException(12.1);
  }
  @Get('structured')
  structured(): never {
    throw new HttpException(
      {
        errors: [
          { code: 'VALIDATION_ERROR', field: 'email', extra: 'private' },
        ],
      },
      400,
    );
  }
}

describe('GlobalExceptionFilter boundary', () => {
  let app: NestExpressApplication;
  let server: Server;
  const requestLog = jest
    .spyOn(Logger.prototype, 'log')
    .mockImplementation(() => undefined);
  const log = jest
    .spyOn(Logger.prototype, 'error')
    .mockImplementation(() => undefined);
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [FailureController],
      providers: [
        { provide: APP_FILTER, useClass: GlobalExceptionFilter },
        { provide: AppConfig, useValue: testConfig() },
      ],
    }).compile();
    app = module.createNestApplication<NestExpressApplication>({
      logger: false,
    });
    configureApp(app);
    await app.init();
    server = app.getHttpServer();
  });
  afterAll(async () => {
    await app.close();
    log.mockRestore();
    requestLog.mockRestore();
  });
  it.each([
    [400, 'BAD_REQUEST'],
    [401, 'INVALID_SESSION'],
    [403, 'ORIGIN_REJECTED'],
    [404, 'NOT_FOUND'],
    [409, 'HTTP_ERROR'],
    [418, 'HTTP_ERROR'],
    [429, 'RATE_LIMITED'],
    [503, 'DEPENDENCY_UNAVAILABLE'],
  ])('preserves HTTP %s with a sanitized envelope', async (status, code) => {
    await request(server)
      .get(`/http/${status}`)
      .expect(Number(status), { errors: [{ code }] });
  });
  it('logs router templates without query or unmatched path input', async () => {
    requestLog.mockClear();
    await request(server).get('/http/418?secret=untrusted-value').expect(418);
    await request(server).get('/untrusted-value').expect(404);
    expect(requestLog).toHaveBeenCalledWith(
      expect.objectContaining({ route: '/http/:status' }),
    );
    expect(requestLog).toHaveBeenCalledWith(
      expect.objectContaining({ route: 'unmatched' }),
    );
    expect(JSON.stringify(requestLog.mock.calls)).not.toContain(
      'untrusted-value',
    );
  });
  it('sanitizes unexpected failures and logs no raw exceptions', async () => {
    await request(server)
      .get('/unknown')
      .expect(500, { errors: [{ code: 'INTERNAL_ERROR' }] });
    expect(log).toHaveBeenCalledWith({
      event: 'request_failed',
      status: 500,
      reason: 'UNEXPECTED_ERROR',
    });
    expect(JSON.stringify(log.mock.calls)).not.toContain('private');
  });
  it('preserves schema-owned fields and emits whole-second Retry-After', async () => {
    await request(server)
      .get('/trusted')
      .expect(400, {
        errors: [{ code: 'FIELD_REQUIRED', field: 'displayName' }],
      });
    await request(server).get('/rate').expect(429).expect('Retry-After', '13');
  });
  it('maps network failures to 503 and whitelists error fields', async () => {
    await request(server)
      .get('/database')
      .expect(503, { errors: [{ code: 'DEPENDENCY_UNAVAILABLE' }] });
    await request(server)
      .get('/structured')
      .expect(400, { errors: [{ code: 'VALIDATION_ERROR' }] });
  });
});
