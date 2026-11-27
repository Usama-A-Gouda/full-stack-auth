import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import SignupPage from './SignupPage';
import { signup } from '@/modules/auth/auth.service';
vi.mock('@/modules/auth/auth.service', () => ({ signup: vi.fn() }));
beforeEach(() => vi.resetAllMocks());
describe('signup form', () => {
  it('shows validation next to fields and does not submit invalid data', async () => {
    render(
      <MemoryRouter>
        <SignupPage />
      </MemoryRouter>,
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Create account' }),
    );
    expect(await screen.findAllByRole('alert')).not.toHaveLength(0);
    expect(signup).not.toHaveBeenCalled();
  });
  it('sends no confirmPassword to the API', async () => {
    vi.mocked(signup).mockResolvedValue({
      id: '1',
      name: 'Ada',
      email: 'ada@example.com',
    });
    render(
      <MemoryRouter>
        <SignupPage />
      </MemoryRouter>,
    );
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Full name'), 'Ada');
    await user.type(screen.getByLabelText('Email address'), 'ada@example.com');
    await user.type(
      screen.getByLabelText('Password', { exact: true }),
      'Abcdef1!',
    );
    await user.type(screen.getByLabelText('Confirm password'), 'Abcdef1!');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(signup).toHaveBeenCalledWith({
      name: 'Ada',
      email: 'ada@example.com',
      password: 'Abcdef1!',
    });
  });
  it('continues to verification after email delivery failure', async () => {
    vi.mocked(signup).mockRejectedValue({
      status: 503,
      errors: [{ code: 'EMAIL_DELIVERY_FAILED' }],
      retryAfter: null,
    });
    render(
      <MemoryRouter>
        <Routes>
          <Route path="/" element={<SignupPage />} />
          <Route path="/verify-email" element={<p>Verification recovery</p>} />
        </Routes>
      </MemoryRouter>,
    );
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Full name'), 'Ada');
    await user.type(screen.getByLabelText('Email address'), 'ada@example.com');
    await user.type(
      screen.getByLabelText('Password', { exact: true }),
      'Abcdef1!',
    );
    await user.type(screen.getByLabelText('Confirm password'), 'Abcdef1!');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(
      await screen.findByText('Verification recovery'),
    ).toBeInTheDocument();
  });
  it('shows a generic localized error for an unexpected failure', async () => {
    vi.mocked(signup).mockRejectedValue(new Error('unexpected'));
    render(
      <MemoryRouter>
        <SignupPage />
      </MemoryRouter>,
    );
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Full name'), 'Ada');
    await user.type(screen.getByLabelText('Email address'), 'ada@example.com');
    await user.type(
      screen.getByLabelText('Password', { exact: true }),
      'Abcdef1!',
    );
    await user.type(screen.getByLabelText('Confirm password'), 'Abcdef1!');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(
      await screen.findByText('Something went wrong. Please try again.'),
    ).toBeInTheDocument();
  });
});
