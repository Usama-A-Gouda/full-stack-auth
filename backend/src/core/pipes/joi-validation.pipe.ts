import { PipeTransform } from '@nestjs/common';
import Joi from 'joi';
import {
  ApiError,
  ERROR_CODES,
  ErrorCode,
  isErrorCode,
} from '@/core/constants/error-codes';
import { ApiException } from '@/core/filters/api.exception';

const RULE_CODES: Readonly<Record<string, ErrorCode>> = {
  'any.required': ERROR_CODES.FIELD_REQUIRED,
  'string.empty': ERROR_CODES.FIELD_REQUIRED,
  'string.base': ERROR_CODES.INVALID_TYPE,
  'object.base': ERROR_CODES.INVALID_TYPE,
  'string.min': ERROR_CODES.STRING_TOO_SHORT,
  'string.max': ERROR_CODES.STRING_TOO_LONG,
  'string.email': ERROR_CODES.INVALID_EMAIL,
  'object.unknown': ERROR_CODES.UNKNOWN_FIELD,
  'string.pattern.base': ERROR_CODES.INVALID_FORMAT,
};

export class JoiValidationPipe<T> implements PipeTransform<unknown, T> {
  private readonly fields: Set<string>;
  constructor(private readonly schema: Joi.ObjectSchema<T>) {
    const keys: unknown = schema.describe().keys;
    this.fields = new Set(
      keys && typeof keys === 'object' ? Object.keys(keys) : [],
    );
  }
  transform(input: unknown): T {
    const result = this.schema
      .required()
      .validate(input, { abortEarly: false, allowUnknown: false });
    if (result.error) {
      const errors: ApiError[] = result.error.details.map((detail) => {
        const namedRule: unknown =
          detail.type === 'string.pattern.name'
            ? detail.context?.name
            : undefined;
        const code = isErrorCode(namedRule)
          ? namedRule
          : isErrorCode(detail.message)
            ? detail.message
            : (RULE_CODES[detail.type] ?? ERROR_CODES.VALIDATION_ERROR);
        const field = detail.path[0];
        // Dynamic unknown keys never become response fields, even within a known object.
        return detail.type !== 'object.unknown' &&
          typeof field === 'string' &&
          this.fields.has(field)
          ? { code, field }
          : { code };
      });
      const unique = errors.filter(
        (error, index) =>
          errors.findIndex(
            (item) => item.code === error.code && item.field === error.field,
          ) === index,
      );
      throw new ApiException(400, unique);
    }
    return result.value;
  }
}
