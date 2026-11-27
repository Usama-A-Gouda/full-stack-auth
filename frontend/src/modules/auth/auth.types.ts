export interface User {
  id: string;
  name: string;
  email: string;
}
export interface SignupRequest {
  name: string;
  email: string;
  password: string;
}
export interface SignupFormValues extends SignupRequest {
  confirmPassword: string;
}
export interface SigninRequest {
  email: string;
  password: string;
}
export interface VerifyEmailRequest {
  email: string;
  otp: string;
}
export interface ResendVerificationRequest {
  email: string;
}
