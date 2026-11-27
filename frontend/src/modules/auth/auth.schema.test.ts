import { describe, expect, it } from 'vitest';
import { signupSchema, signinSchema, verifyEmailSchema } from './auth.schema';
const valid = {
  name: 'Ada Lovelace',
  email: ' Ada@Example.com ',
  password: 'Abcdef1!',
};
describe('auth validation', () => {
  it('normalizes name and email but preserves password', () => {
    const result = signupSchema.validate({
      ...valid,
      confirmPassword: valid.password,
    });
    expect(result.error).toBeUndefined();
    expect(result.value).toMatchObject({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      password: valid.password,
    });
  });
  it('requires ASCII letter, digit and punctuation and matching confirmation', () => {
    for (const password of ['abcdefgh', '12345678!', 'Abcdef12', 'Äöüßé1!'])
      expect(
        signupSchema.validate({ ...valid, password, confirmPassword: password })
          .error,
      ).toBeDefined();
    expect(
      signupSchema.validate({ ...valid, confirmPassword: 'different' }).error,
    ).toBeDefined();
  });
  it('uses less strict signin password rule and a six digit OTP string', () => {
    expect(
      signinSchema.validate({ email: valid.email, password: 'a' }).error,
    ).toBeUndefined();
    expect(
      verifyEmailSchema.validate({ email: valid.email, otp: '001234' }).error,
    ).toBeUndefined();
    expect(
      verifyEmailSchema.validate({ email: valid.email, otp: 1234 }).error,
    ).toBeDefined();
  });
});
