import { useEffect, useState, type ReactNode } from 'react';
import { ERROR_CODES } from '@/constants/error-codes';
import { isNormalizedApiError } from '@/services/api.service';
import * as authService from './auth.service';
import type { SigninRequest } from './auth.types';
import { AuthContext, type AuthState } from './auth-context';
function invalidSession(error: unknown): boolean {
  return (
    isNormalizedApiError(error) &&
    error.status === 401 &&
    error.errors.some((item) => item.code === ERROR_CODES.INVALID_SESSION)
  );
}
async function loadSession(): Promise<AuthState> {
  try {
    return { status: 'authenticated', user: await authService.me() };
  } catch (error) {
    return {
      status: invalidSession(error) ? 'guest' : 'unavailable',
      user: null,
    };
  }
}
export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<AuthState>({
    status: 'loading',
    user: null,
  });
  async function retry(): Promise<void> {
    setAuth({ status: 'loading', user: null });
    setAuth(await loadSession());
  }
  useEffect(() => {
    let active = true;
    void loadSession().then((state) => {
      if (active) setAuth(state);
    });
    return () => {
      active = false;
    };
  }, []);
  async function signIn(body: SigninRequest): Promise<void> {
    const user = await authService.signin(body);
    setAuth({ status: 'authenticated', user });
  }
  async function signOut(): Promise<void> {
    try {
      await authService.logout();
      setAuth({ status: 'guest', user: null });
    } catch (error) {
      if (invalidSession(error)) setAuth({ status: 'guest', user: null });
      else throw error;
    }
  }
  return (
    <AuthContext.Provider value={{ auth, signIn, signOut, retry }}>
      {children}
    </AuthContext.Provider>
  );
}
