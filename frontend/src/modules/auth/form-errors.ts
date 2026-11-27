import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import {
  ERROR_CODES,
  isErrorCode,
  type ErrorCode,
} from '@/constants/error-codes';
import { toApiError } from '@/services/api.service';
import type { NormalizedApiError } from '@/types/api.types';
export function fieldCode(
  type: string,
  message: string,
  field?: string,
): ErrorCode {
  if (isErrorCode(message)) return message;
  for (const code of [
    ERROR_CODES.PASSWORD_LETTER_REQUIRED,
    ERROR_CODES.PASSWORD_NUMBER_REQUIRED,
    ERROR_CODES.PASSWORD_SPECIAL_REQUIRED,
  ])
    if (message.includes(code)) return code;
  if (type === 'string.min' && field === 'password')
    return ERROR_CODES.PASSWORD_TOO_SHORT;
  if (type === 'string.max' && field === 'password')
    return ERROR_CODES.PASSWORD_TOO_LONG;
  if (type === 'string.pattern.base' && field === 'otp')
    return ERROR_CODES.OTP_FORMAT_INVALID;
  const map: Record<string, ErrorCode> = {
    'any.required': ERROR_CODES.FIELD_REQUIRED,
    'string.empty': ERROR_CODES.FIELD_REQUIRED,
    'string.email': ERROR_CODES.INVALID_EMAIL,
    'string.min': ERROR_CODES.STRING_TOO_SHORT,
    'string.max': ERROR_CODES.STRING_TOO_LONG,
    'string.length': ERROR_CODES.OTP_FORMAT_INVALID,
    'any.only': ERROR_CODES.PASSWORD_MISMATCH,
    'string.pattern.base': ERROR_CODES.INVALID_FORMAT,
    'string.base': ERROR_CODES.INVALID_TYPE,
  };
  return map[type] ?? ERROR_CODES.VALIDATION_ERROR;
}
export function applyApiErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly Path<T>[],
): NormalizedApiError {
  const normalized = toApiError(error);
  for (const item of normalized.errors) {
    const field = fields.find((field) => field === item.field);
    if (field) setError(field, { type: 'server', message: item.code });
  }
  return normalized;
}
export function generalCode(
  error: NormalizedApiError | null,
  fields: readonly string[],
): ErrorCode | null {
  if (!error) return null;
  return (
    error.errors.find((item) => !item.field || !fields.includes(item.field))
      ?.code ?? null
  );
}
