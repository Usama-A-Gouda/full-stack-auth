import { ResendLimitService } from './resend-limit.service';
import { RedisService } from '../../core/redis/redis.service';
import { AppConfig } from '../../core/config/config.module';
import { testConfig } from '../../../test/test-config';
import { Test } from '@nestjs/testing';

describe('Resend limits', () => {
  const set = jest.fn();
  const pttl = jest.fn();
  const get = jest.fn();
  const exec = jest.fn();
  const transaction = {
    incr: jest.fn(),
    pexpire: jest.fn(),
    exec,
  };
  transaction.incr.mockReturnValue(transaction);
  transaction.pexpire.mockReturnValue(transaction);
  const redis = { client: { set, get, pttl, multi: () => transaction } };
  let limits: ResendLimitService;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      providers: [
        ResendLimitService,
        { provide: RedisService, useValue: redis },
        { provide: AppConfig, useValue: testConfig() },
      ],
    }).compile();
    limits = module.get(ResendLimitService);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    set.mockResolvedValue('OK');
    pttl.mockResolvedValue(60_000);
    get.mockResolvedValue(null);
    exec.mockResolvedValue([
      [null, 1],
      [null, 1],
    ]);
  });

  it('does not count initial issuance against the resend budget', async () => {
    await limits.startInitialCooldown('user@example.test');
    expect(transaction.incr).not.toHaveBeenCalled();
    expect(set.mock.calls[0]).toEqual([
      expect.stringMatching(/^auth:verification:[a-f0-9]{64}:cooldown$/),
      '1',
      'PX',
      60_000,
    ]);
  });

  it('reserves a cooldown and an atomic fixed quota window', async () => {
    await limits.reserveResend('user@example.test');
    expect(set).toHaveBeenCalledWith(
      expect.stringMatching(/^auth:verification:[a-f0-9]{64}:cooldown$/),
      '1',
      'PX',
      60_000,
      'NX',
    );
    expect(transaction.pexpire).toHaveBeenCalledWith(
      expect.stringContaining(':resends'),
      600_000,
      'NX',
    );
  });

  it('reports cooldown and quota delays as whole seconds', async () => {
    set.mockResolvedValueOnce(null);
    pttl.mockResolvedValueOnce(59_001);
    await expect(
      limits.reserveResend('user@example.test'),
    ).rejects.toMatchObject({
      status: 429,
      retryAfterSeconds: 60,
    });
    exec.mockResolvedValueOnce([
      [null, 4],
      [null, 0],
    ]);
    pttl.mockResolvedValueOnce(80_001);
    await expect(
      limits.reserveResend('user@example.test'),
    ).rejects.toMatchObject({
      status: 429,
      retryAfterSeconds: 81,
    });
  });

  it('treats keys expiring before PTTL as normal rate-limit expiry', async () => {
    set.mockResolvedValueOnce(null);
    pttl.mockResolvedValueOnce(-2);
    await expect(
      limits.reserveResend('user@example.test'),
    ).rejects.toMatchObject({ status: 429, retryAfterSeconds: 1 });

    set.mockResolvedValueOnce(null);
    get.mockResolvedValueOnce('3');
    pttl.mockResolvedValueOnce(60_000).mockResolvedValueOnce(-2);
    await expect(
      limits.reserveResend('user@example.test'),
    ).rejects.toMatchObject({ status: 429, retryAfterSeconds: 60 });

    exec.mockResolvedValueOnce([
      [null, 4],
      [null, 0],
    ]);
    pttl.mockResolvedValueOnce(-2);
    await expect(
      limits.reserveResend('user@example.test'),
    ).rejects.toMatchObject({ status: 429, retryAfterSeconds: 60 });
  });

  it('fails closed on Redis errors and malformed MULTI/EXEC results', async () => {
    exec.mockResolvedValueOnce([[null, 1]]);
    await expect(
      limits.reserveResend('user@example.test'),
    ).rejects.toMatchObject({
      status: 503,
    });
    set.mockRejectedValueOnce(new Error('private redis details'));
    await expect(
      limits.reserveResend('user@example.test'),
    ).rejects.toMatchObject({
      status: 503,
    });
  });
});
