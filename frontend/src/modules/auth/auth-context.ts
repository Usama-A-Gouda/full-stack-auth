import { createContext, useContext } from 'react';
import type { SigninRequest, User } from './auth.types';
export type AuthState =
  | { status: 'loading' | 'guest' | 'unavailable'; user: null }
  | { status: 'authenticated'; user: User };
export interface AuthContextValue {
  auth: AuthState;
  signIn: (body: SigninRequest) => Promise<void>;
  signOut: () => Promise<void>;
  retry: () => Promise<void>;
}
export const AuthContext = createContext<AuthContextValue | null>(null);
export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('AuthProvider is missing');
  return value;
}
