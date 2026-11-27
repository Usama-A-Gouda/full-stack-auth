import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './AuthContext';
import { ProtectedRoute, GuestRoute } from '@/routes/AuthRoutes';
import * as authService from './auth.service';
vi.mock('./auth.service', () => ({
  me: vi.fn(),
  signin: vi.fn(),
  logout: vi.fn(),
}));
function routes() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <AuthProvider>
        <Routes>
          <Route element={<ProtectedRoute />}>
            <Route path="/" element={<p>Private page</p>} />
          </Route>
          <Route element={<GuestRoute />}>
            <Route path="/signin" element={<p>Sign in page</p>} />
          </Route>
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
}
beforeEach(() => vi.resetAllMocks());
describe('authentication initialization and guards', () => {
  it('keeps private page while a real user is loaded', async () => {
    vi.mocked(authService.me).mockResolvedValue({
      id: '1',
      name: 'Ada',
      email: 'ada@example.com',
    });
    routes();
    expect(await screen.findByText('Private page')).toBeInTheDocument();
  });
  it('redirects invalid session to signin', async () => {
    vi.mocked(authService.me).mockRejectedValue({
      status: 401,
      errors: [{ code: 'INVALID_SESSION' }],
      retryAfter: null,
    });
    routes();
    expect(await screen.findByText('Sign in page')).toBeInTheDocument();
  });
  it('keeps service failure distinct from guest', async () => {
    vi.mocked(authService.me).mockRejectedValue({
      status: 503,
      errors: [{ code: 'DEPENDENCY_UNAVAILABLE' }],
      retryAfter: null,
    });
    routes();
    expect(
      await screen.findByText(
        'The service is temporarily unavailable. Please try again.',
      ),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByText('Sign in page')).not.toBeInTheDocument(),
    );
  });
});
