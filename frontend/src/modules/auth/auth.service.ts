import { api } from '@/services/api.service';
import type { ApiEnvelope } from '@/types/api.types';
import type {
  ResendVerificationRequest,
  SigninRequest,
  SignupRequest,
  User,
  VerifyEmailRequest,
} from './auth.types';
export async function signup(body: SignupRequest): Promise<User> {
  const response = await api.post<ApiEnvelope<User>>('/auth/signup', body);
  return response.data.data;
}
export async function signin(body: SigninRequest): Promise<User> {
  const response = await api.post<ApiEnvelope<User>>('/auth/signin', body);
  return response.data.data;
}
export async function me(): Promise<User> {
  const response = await api.get<ApiEnvelope<User>>('/auth/me');
  return response.data.data;
}
export async function logout(): Promise<void> {
  await api.post<void>('/auth/logout');
}
export async function verifyEmail(body: VerifyEmailRequest): Promise<void> {
  await api.post<void>('/auth/verify-email', body);
}
export async function resendVerification(
  body: ResendVerificationRequest,
): Promise<void> {
  await api.post<void>('/auth/resend-verification', body);
}
