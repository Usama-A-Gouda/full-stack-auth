import { RedisService } from './redis.service';
import { testConfig } from '../../../test/test-config';

describe('Redis revocation', () => {
  let service: RedisService;
  beforeEach(() => {
    service = new RedisService(testConfig());
  });
  afterEach(() => {
    service.onModuleDestroy();
    jest.restoreAllMocks();
  });
  it('stores only the current jti for its remaining lifetime', async () => {
    jest.spyOn(Date, 'now').mockReturnValue(100000);
    const set = jest.spyOn(service.client, 'set').mockResolvedValue('OK');
    await service.revoke('session-id', 125);
    expect(set).toHaveBeenCalledWith('auth:revoked:session-id', '1', 'EX', 25);
    await service.revoke('expired-session', 99);
    expect(set).toHaveBeenCalledTimes(1);
  });
  it('fails closed on both read and write failures', async () => {
    jest
      .spyOn(service.client, 'exists')
      .mockRejectedValue(new Error('private details'));
    jest
      .spyOn(service.client, 'set')
      .mockRejectedValue(new Error('private details'));
    await expect(service.isRevoked('id')).rejects.toMatchObject({
      status: 503,
    });
    await expect(
      service.revoke('id', Math.floor(Date.now() / 1000) + 60),
    ).rejects.toMatchObject({ status: 503 });
  });
});
