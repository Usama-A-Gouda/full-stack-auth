import Joi from 'joi';
import type {
  SignupFormValues,
  SigninRequest,
  VerifyEmailRequest,
  ResendVerificationRequest,
} from './auth.types';
const email = Joi.string()
  .trim()
  .lowercase()
  .max(254)
  .email({ tlds: { allow: false } })
  .required();
const password = Joi.string()
  .min(8)
  .max(128)
  .pattern(/[A-Za-z]/, { name: 'PASSWORD_LETTER_REQUIRED' })
  .pattern(/[0-9]/, { name: 'PASSWORD_NUMBER_REQUIRED' })
  .pattern(/[!-/:-@[-`{-~]/, { name: 'PASSWORD_SPECIAL_REQUIRED' })
  .required();
export const signupSchema = Joi.object<SignupFormValues>({
  name: Joi.string().trim().min(3).max(100).required(),
  email,
  password,
  confirmPassword: Joi.string().required().valid(Joi.ref('password')),
});
export const signinSchema = Joi.object<SigninRequest>({
  email,
  password: Joi.string().min(1).max(128).required(),
});
export const verifyEmailSchema = Joi.object<VerifyEmailRequest>({
  email,
  otp: Joi.string()
    .length(6)
    .pattern(/^[0-9]{6}$/)
    .required(),
});
export const resendVerificationSchema = Joi.object<ResendVerificationRequest>({
  email,
});
