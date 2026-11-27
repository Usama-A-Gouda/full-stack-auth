import axios, { AxiosError } from 'axios';
import { ERROR_CODES, isErrorCode } from '@/constants/error-codes';
import type { ApiErrorItem, NormalizedApiError } from '@/types/api.types';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  withCredentials: true,
  timeout: 15000,
});
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
export function normalizeApiError(error: unknown): NormalizedApiError {
  if (!axios.isAxiosError(error))
    return {
      status: null,
      errors: [{ code: ERROR_CODES.UNKNOWN_ERROR }],
      retryAfter: null,
    };
  const responseError: AxiosError<unknown> = error;
  const status = responseError.response?.status ?? null;
  const body: unknown = responseError.response?.data;
  const items: ApiErrorItem[] =
    isRecord(body) && Array.isArray(body.errors)
      ? body.errors.flatMap((item: unknown) =>
          isRecord(item) && isErrorCode(item.code)
            ? [
                {
                  code: item.code,
                  ...(typeof item.field === 'string'
                    ? { field: item.field }
                    : {}),
                },
              ]
            : [],
        )
      : [];
  const retryValue = responseError.response?.headers?.['retry-after'];
  const seconds =
    typeof retryValue === 'string'
      ? Number(retryValue)
      : typeof retryValue === 'number'
        ? retryValue
        : NaN;
  const retryAfter =
    Number.isFinite(seconds) && seconds >= 0 ? Math.ceil(seconds) : null;
  return {
    status,
    errors: items.length
      ? items
      : [
          {
            code:
              status === null
                ? ERROR_CODES.NETWORK_ERROR
                : ERROR_CODES.UNKNOWN_ERROR,
          },
        ],
    retryAfter,
  };
}
export function toApiError(error: unknown): NormalizedApiError {
  return isNormalizedApiError(error) ? error : normalizeApiError(error);
}
export function isNormalizedApiError(
  value: unknown,
): value is NormalizedApiError {
  return (
    isRecord(value) &&
    (typeof value.status === 'number' || value.status === null) &&
    Array.isArray(value.errors) &&
    'retryAfter' in value
  );
}
api.interceptors.response.use(
  (response) => response,
  (error) => Promise.reject(normalizeApiError(error)),
);
