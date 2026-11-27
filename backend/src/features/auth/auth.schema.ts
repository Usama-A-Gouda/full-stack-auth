import Joi from 'joi';
import { ERROR_CODES } from '@/core/constants/error-codes';
import {
  SignupRequest,
  SigninRequest,
  SessionClaims,
  VerifyEmailRequest,
  ResendVerificationRequest,
} from '@/features/auth/auth.types';

const email = Joi.string()
  .trim()
  .lowercase()
  .max(254)
  .email({ tlds: { allow: false } })
  .required();
// Letters: ASCII A-Z/a-z; digits: ASCII 0-9; special: printable ASCII punctuation.
// Whitespace is preserved and does not satisfy the special-character requirement.
export const signupSchema = Joi.object<SignupRequest>({
  name: Joi.string().trim().min(3).max(100).required(),
  email,
  password: Joi.string()
    .min(8)
    .max(128)
    .pattern(/[A-Za-z]/, { name: ERROR_CODES.PASSWORD_LETTER_REQUIRED })
    .pattern(/[0-9]/, { name: ERROR_CODES.PASSWORD_NUMBER_REQUIRED })
    .pattern(/[!-/:-@[-`{-~]/, { name: ERROR_CODES.PASSWORD_SPECIAL_REQUIRED })
    .required()
    .messages({
      'string.min': ERROR_CODES.PASSWORD_TOO_SHORT,
      'string.max': ERROR_CODES.PASSWORD_TOO_LONG,
    }),
});
export const signinSchema = Joi.object<SigninRequest>({
  email,
  password: Joi.string()
    .min(1)
    .max(128)
    .required()
    .messages({ 'string.max': ERROR_CODES.PASSWORD_TOO_LONG }),
});
export const sessionSchema = Joi.object<SessionClaims>({
  sub: Joi.string().hex().length(24).required(),
  jti: Joi.string().guid({ version: 'uuidv4' }).required(),
  iat: Joi.number().integer().min(0).required(),
  exp: Joi.number().integer().greater(Joi.ref('iat')).required(),
});

export const verifyEmailSchema = Joi.object<VerifyEmailRequest>({
  email,
  otp: Joi.string()
    .length(6)
    .pattern(/^[0-9]{6}$/)
    .required()
    .messages({
      'string.length': ERROR_CODES.OTP_FORMAT_INVALID,
      'string.pattern.base': ERROR_CODES.OTP_FORMAT_INVALID,
    }),
});
export const resendVerificationSchema = Joi.object<ResendVerificationRequest>({
  email,
});
