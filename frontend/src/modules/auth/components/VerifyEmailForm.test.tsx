import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import VerifyEmailForm from './VerifyEmailForm';
afterEach(() => vi.useRealTimers());
describe('resend deadline', () => {
  it('derives the countdown from an absolute deadline', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-27T12:00:00Z'));
    const deadline = Date.now() + 60000;
    render(
      <MemoryRouter
        initialEntries={[
          {
            pathname: '/verify-email',
            state: { email: 'ada@example.com', deadline },
          },
        ]}
      >
        <VerifyEmailForm />
      </MemoryRouter>,
    );
    expect(
      screen.getByRole('button', { name: 'Resend in 60s' }),
    ).toBeDisabled();
    act(() => {
      vi.setSystemTime(new Date('2026-11-27T12:00:10Z'));
      vi.advanceTimersByTime(500);
    });
    expect(
      screen.getByRole('button', { name: 'Resend in 50s' }),
    ).toBeDisabled();
  });
});
