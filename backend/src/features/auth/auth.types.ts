import type { Request } from 'express';

export interface SignupRequest {
  name: string;
  email: string;
  password: string;
}
export interface SigninRequest {
  email: string;
  password: string;
}
export interface UserResponse {
  id: string;
  name: string;
  email: string;
}
export interface UserEnvelope {
  data: UserResponse;
}
export interface SessionClaims {
  sub: string;
  jti: string;
  iat: number;
  exp: number;
}
export interface SessionRequest extends Request {
  auth?: SessionClaims;
}
export interface SigninResult {
  user: UserResponse;
  token: string;
}

export interface VerifyEmailRequest {
  email: string;
  otp: string;
}
export interface ResendVerificationRequest {
  email: string;
}
