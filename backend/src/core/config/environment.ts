import Joi from 'joi';

export interface Environment {
  NODE_ENV: 'development' | 'test' | 'production';
  PORT: number;
  HOST: 'localhost' | '0.0.0.0';
  MONGODB_URI: string;
  REDIS_HOST: string;
  REDIS_PORT: number;
  REDIS_DB: number;
  JWT_SECRET: string;
  JWT_EXPIRES_IN: number;
  FRONTEND_URL: string;
  COOKIE_SECURE: boolean;
  OTP_HMAC_SECRET: string;
  OTP_TTL_SECONDS: number;
  SMTP_HOST: string;
  SMTP_PORT: number;
  SMTP_FROM: string;
  SMTP_SECURE: boolean;
  SMTP_REQUIRE_TLS: boolean;
  SMTP_USER?: string;
  SMTP_PASS?: string;
  RATE_RESEND_LIMIT: number;
  RATE_RESEND_TTL_MS: number;
  RATE_VERIFY_LIMIT: number;
  RATE_VERIFY_TTL_MS: number;
  RATE_GLOBAL_LIMIT: number;
  RATE_GLOBAL_TTL_MS: number;
  RATE_SIGNUP_LIMIT: number;
  RATE_SIGNUP_TTL_MS: number;
  RATE_SIGNIN_LIMIT: number;
  RATE_SIGNIN_TTL_MS: number;
  RATE_SIGNIN_ACCOUNT_LIMIT: number;
  RATE_SIGNIN_ACCOUNT_TTL_MS: number;
}

const positive = (value: number) =>
  Joi.number().integer().min(1).max(2147483647).default(value);
const environmentSchema = Joi.object<Environment>({
  NODE_ENV: Joi.string()
    .valid('development', 'test', 'production')
    .default('development'),
  PORT: Joi.number().port().min(1).default(3000),
  HOST: Joi.string().valid('localhost', '0.0.0.0').default('localhost'),
  MONGODB_URI: Joi.string()
    .uri({ scheme: ['mongodb', 'mongodb+srv'] })
    .required(),
  REDIS_HOST: Joi.string().hostname().required(),
  REDIS_PORT: Joi.number().port().min(1).default(6379),
  REDIS_DB: Joi.number().integer().min(0).max(15).default(0),
  JWT_SECRET: Joi.string()
    .min(32)
    .max(512)
    .pattern(/^(?!.*(?:change-me|replace-me|your-secret)).+$/i)
    .required(),
  JWT_EXPIRES_IN: Joi.number().integer().min(60).max(86400).default(3600),
  FRONTEND_URL: Joi.string()
    .uri({ scheme: ['http', 'https'] })
    .custom((value: string, helpers) => {
      const url = new URL(value);
      if (url.origin !== value || url.username || url.password)
        return helpers.error('any.invalid');
      return value;
    })
    .required(),
  COOKIE_SECURE: Joi.boolean().when('NODE_ENV', {
    is: 'production',
    then: Joi.valid(true).required(),
    otherwise: Joi.optional().default(false),
  }),
  OTP_HMAC_SECRET: Joi.string()
    .min(32)
    .max(512)
    .invalid(Joi.ref('JWT_SECRET'))
    .required(),
  OTP_TTL_SECONDS: Joi.number().integer().min(1).max(300).default(300),
  SMTP_HOST: Joi.string().hostname().required(),
  SMTP_PORT: Joi.number().port().min(1).default(1025),
  SMTP_FROM: Joi.string()
    .email({ tlds: { allow: false } })
    .required(),
  SMTP_SECURE: Joi.boolean().default(false),
  SMTP_REQUIRE_TLS: Joi.boolean().default(false),
  SMTP_USER: Joi.string().empty('').optional(),
  SMTP_PASS: Joi.string().empty('').optional(),
  RATE_RESEND_LIMIT: positive(3),
  RATE_RESEND_TTL_MS: positive(600000),
  RATE_VERIFY_LIMIT: positive(10),
  RATE_VERIFY_TTL_MS: positive(60000),
  RATE_GLOBAL_LIMIT: positive(100),
  RATE_GLOBAL_TTL_MS: positive(60000),
  RATE_SIGNUP_LIMIT: positive(5),
  RATE_SIGNUP_TTL_MS: positive(600000),
  RATE_SIGNIN_LIMIT: positive(5),
  RATE_SIGNIN_TTL_MS: positive(60000),
  RATE_SIGNIN_ACCOUNT_LIMIT: positive(5),
  RATE_SIGNIN_ACCOUNT_TTL_MS: positive(900000),
}).and('SMTP_USER', 'SMTP_PASS');

export class EnvironmentValidationError extends Error {
  constructor(readonly fields: string[]) {
    super('Invalid environment configuration');
  }
}

export function validateEnvironment(input: NodeJS.ProcessEnv): Environment {
  const result = environmentSchema.validate(input, {
    abortEarly: false,
    allowUnknown: true,
  });
  if (result.error)
    throw new EnvironmentValidationError(
      result.error.details.map((detail) =>
        String(detail.path[0] ?? 'SMTP_AUTH'),
      ),
    );
  const value: Environment = result.value;
  if (
    value.NODE_ENV === 'production' &&
    !value.FRONTEND_URL.startsWith('https://')
  ) {
    throw new EnvironmentValidationError(['FRONTEND_URL']);
  }
  if (
    value.NODE_ENV === 'production' &&
    !value.SMTP_SECURE &&
    !value.SMTP_REQUIRE_TLS
  )
    throw new EnvironmentValidationError(['SMTP_REQUIRE_TLS']);
  return value;
}
