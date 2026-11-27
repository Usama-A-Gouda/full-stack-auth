import { applyDecorators } from '@nestjs/common';
import {
  ApiBody,
  ApiCookieAuth,
  ApiHeader,
  ApiOperation,
  ApiResponse,
  ApiTags,
  type SchemaObject,
} from '@nestjs/swagger';
import { ERROR_CODES } from '@/core/constants/error-codes';

const USER = {
  type: 'object',
  required: ['id', 'name', 'email'],
  properties: {
    id: { type: 'string' },
    name: { type: 'string' },
    email: { type: 'string', format: 'email' },
  },
} satisfies SchemaObject;
const USER_ENVELOPE = {
  type: 'object',
  required: ['data'],
  properties: { data: USER },
} satisfies SchemaObject;
const ERROR_ENVELOPE = {
  type: 'object',
  required: ['errors'],
  properties: {
    errors: {
      type: 'array',
      minItems: 1,
      items: {
        type: 'object',
        required: ['code'],
        properties: {
          code: { type: 'string', enum: Object.values(ERROR_CODES) },
          field: {
            type: 'string',
            description: 'Present for schema-owned field errors only.',
          },
        },
      },
    },
  },
} satisfies SchemaObject;
const EMAIL = {
  type: 'string',
  format: 'email',
  maxLength: 254,
  description: 'Trimmed and lowercased by Joi.',
} satisfies SchemaObject;
const ORIGIN = ApiHeader({
  name: 'Origin',
  description:
    'Must exactly match the configured frontend origin for state-changing requests.',
  required: true,
});
const ORIGIN_RESPONSE = ApiResponse({
  status: 403,
  description: 'Origin rejected; signin can also report unverified email.',
  schema: ERROR_ENVELOPE,
});
const BAD_REQUEST = ApiResponse({
  status: 400,
  description: 'Validation or OTP error.',
  schema: ERROR_ENVELOPE,
});
const COMMON = [
  ApiResponse({
    status: 429,
    description: 'IP/account rate limit or resend cooldown.',
    headers: {
      'Retry-After': {
        description: 'Whole seconds before retrying.',
        schema: { type: 'integer' },
      },
    },
    schema: ERROR_ENVELOPE,
  }),
  ApiResponse({
    status: 500,
    description: 'Sanitized unexpected failure.',
    schema: ERROR_ENVELOPE,
  }),
  ApiResponse({
    status: 503,
    description: 'Dependency unavailable, including email delivery failure.',
    schema: ERROR_ENVELOPE,
  }),
];
export const AuthOpenApi = {
  controller: () => applyDecorators(ApiTags('Authentication'), ...COMMON),
  signup: () =>
    applyDecorators(
      ApiOperation({
        summary: 'Create an unverified account and send its code',
      }),
      ORIGIN,
      ORIGIN_RESPONSE,
      ApiBody({
        schema: {
          type: 'object',
          required: ['name', 'email', 'password'],
          additionalProperties: false,
          properties: {
            name: { type: 'string', minLength: 3, maxLength: 100 },
            email: EMAIL,
            password: {
              type: 'string',
              minLength: 8,
              maxLength: 128,
              description:
                'Requires an ASCII letter, digit and printable ASCII punctuation. Whitespace is preserved.',
            },
          },
        },
      }),
      ApiResponse({
        status: 201,
        description: 'Account created; no session cookie.',
        schema: USER_ENVELOPE,
      }),
      BAD_REQUEST,
      ApiResponse({
        status: 409,
        description: 'Email already exists.',
        schema: ERROR_ENVELOPE,
      }),
    ),
  signin: () =>
    applyDecorators(
      ApiOperation({ summary: 'Sign in with a verified account' }),
      ORIGIN,
      ORIGIN_RESPONSE,
      ApiBody({
        schema: {
          type: 'object',
          required: ['email', 'password'],
          additionalProperties: false,
          properties: {
            email: EMAIL,
            password: { type: 'string', minLength: 1, maxLength: 128 },
          },
        },
      }),
      ApiResponse({
        status: 200,
        description:
          'User data and HttpOnly SameSite=Strict auth_session cookie.',
        schema: USER_ENVELOPE,
        headers: {
          'Set-Cookie': {
            description:
              'HttpOnly session cookie; Secure in HTTPS deployments.',
            schema: { type: 'string' },
          },
        },
      }),
      BAD_REQUEST,
      ApiResponse({
        status: 401,
        description: 'Invalid credentials.',
        schema: ERROR_ENVELOPE,
      }),
    ),
  me: () =>
    applyDecorators(
      ApiOperation({ summary: 'Get the current session user' }),
      ApiCookieAuth('auth_session'),
      ApiResponse({
        status: 200,
        description: 'Current user.',
        schema: USER_ENVELOPE,
      }),
      ApiResponse({
        status: 401,
        description: 'Invalid or expired session.',
        schema: ERROR_ENVELOPE,
      }),
    ),
  logout: () =>
    applyDecorators(
      ApiOperation({ summary: 'Revoke the current session' }),
      ApiCookieAuth('auth_session'),
      ORIGIN,
      ORIGIN_RESPONSE,
      ApiResponse({ status: 204, description: 'Revoked and cookie cleared.' }),
      ApiResponse({
        status: 401,
        description: 'Invalid or expired session.',
        schema: ERROR_ENVELOPE,
      }),
    ),
  verifyEmail: () =>
    applyDecorators(
      ApiOperation({ summary: 'Verify email with a six-digit code' }),
      ORIGIN,
      ORIGIN_RESPONSE,
      ApiBody({
        schema: {
          type: 'object',
          required: ['email', 'otp'],
          additionalProperties: false,
          properties: {
            email: EMAIL,
            otp: {
              type: 'string',
              pattern: '^[0-9]{6}$',
              description: 'Six-digit string, including leading zeroes.',
            },
          },
        },
      }),
      ApiResponse({
        status: 204,
        description: 'Email verified; no session created.',
      }),
      BAD_REQUEST,
    ),
  resendVerification: () =>
    applyDecorators(
      ApiOperation({ summary: 'Request a new verification code' }),
      ORIGIN,
      ORIGIN_RESPONSE,
      ApiBody({
        schema: {
          type: 'object',
          required: ['email'],
          additionalProperties: false,
          properties: { email: EMAIL },
        },
      }),
      ApiResponse({
        status: 204,
        description:
          'Generic success for eligible, missing and already verified accounts.',
      }),
      BAD_REQUEST,
    ),
} as const;
