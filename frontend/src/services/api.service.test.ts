import axios from 'axios';
import { describe, expect, it } from 'vitest';
import { api, normalizeApiError } from './api.service';
describe('API error boundary', () => {
  it('preserves status, field codes and Retry-After', () => {
    const error = new axios.AxiosError(
      'bad',
      'ERR_BAD_RESPONSE',
      undefined,
      undefined,
      {
        data: { errors: [{ code: 'FIELD_REQUIRED', field: 'email' }] },
        status: 429,
        statusText: '',
        headers: { 'retry-after': '17' },
        config: { headers: new axios.AxiosHeaders() },
      },
    );
    expect(normalizeApiError(error)).toEqual({
      status: 429,
      errors: [{ code: 'FIELD_REQUIRED', field: 'email' }],
      retryAfter: 17,
    });
  });
  it('uses fallback for unknown backend code and network failures', () => {
    const error = new axios.AxiosError(
      'bad',
      'ERR_BAD_RESPONSE',
      undefined,
      undefined,
      {
        data: { errors: [{ code: 'SECRET_CODE' }] },
        status: 500,
        statusText: '',
        headers: {},
        config: { headers: new axios.AxiosHeaders() },
      },
    );
    expect(normalizeApiError(error).errors[0]?.code).toBe('UNKNOWN_ERROR');
    expect(
      normalizeApiError(new axios.AxiosError('offline')).errors[0]?.code,
    ).toBe('NETWORK_ERROR');
  });
  it('treats timeouts as connection failures', () => {
    expect(api.defaults.timeout).toBe(15000);
    expect(
      normalizeApiError(new axios.AxiosError('timeout', 'ECONNABORTED')),
    ).toEqual({
      status: null,
      errors: [{ code: 'NETWORK_ERROR' }],
      retryAfter: null,
    });
  });
  it('keeps successful Axios payloads unchanged', async () => {
    const payload = {
      data: { id: '1', name: 'Ada', email: 'ada@example.com' },
    };
    const response = await api.get('/auth/me', {
      adapter: async (config) => ({
        data: payload,
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      }),
    });
    expect(response.data).toBe(payload);
  });
  it('rejects normalized failures through the interceptor', async () => {
    const failure = new axios.AxiosError(
      'rate limited',
      'ERR_BAD_RESPONSE',
      undefined,
      undefined,
      {
        data: { errors: [{ code: 'RATE_LIMITED' }] },
        status: 429,
        statusText: 'Too Many Requests',
        headers: { 'retry-after': '9' },
        config: { headers: new axios.AxiosHeaders() },
      },
    );
    await expect(
      api.get('/auth/me', {
        adapter: async () => {
          throw failure;
        },
      }),
    ).rejects.toEqual({
      status: 429,
      errors: [{ code: 'RATE_LIMITED' }],
      retryAfter: 9,
    });
  });
});
