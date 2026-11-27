import type { ErrorCode } from '@/constants/error-codes';
export interface ApiEnvelope<T> {
  data: T;
}
export interface ApiErrorItem {
  code: ErrorCode;
  field?: string;
}
export interface NormalizedApiError {
  status: number | null;
  errors: ApiErrorItem[];
  retryAfter: number | null;
}
