import Joi from 'joi';
import { ApiException } from '../../core/filters/api.exception';
import { JoiValidationPipe } from '../../core/pipes/joi-validation.pipe';
import { signupSchema, signinSchema } from './auth.schema';

const valid = {
  name: 'Example User',
  email: 'user@example.com',
  password: 'Password1!',
};
const pipe = new JoiValidationPipe(signupSchema);
describe('Auth input boundary', () => {
  it('normalizes only name/email and preserves password whitespace', () => {
    expect(
      pipe.transform({
        name: '  Example User  ',
        email: '  USER@EXAMPLE.COM ',
        password: ' Password1! ',
      }),
    ).toEqual({ ...valid, password: ' Password1! ' });
  });
  it.each([
    { name: 'ab' },
    { name: 'a'.repeat(101) },
    { email: 'invalid' },
    { password: 'short1!' },
    { password: 'abcdefgh!' },
    { password: '12345678!' },
    { password: 'Password1 ' },
    { password: 'x'.repeat(129) + '1!' },
    { password: 123456789 },
    { name: ['user'] },
    { extra: true },
  ])('rejects invalid signup fields %o', (changes) => {
    expect(() => pipe.transform({ ...valid, ...changes })).toThrow(
      ApiException,
    );
  });
  it('collects field errors without leaking values or unknown property names', () => {
    try {
      pipe.transform({
        name: '',
        email: 'bad',
        password: 'secret',
        'sensitive-value': true,
      });
    } catch (error: unknown) {
      if (!(error instanceof ApiException)) throw error;
      const body: unknown = error.getResponse();
      expect(body).toHaveProperty(
        'errors',
        expect.arrayContaining([
          { code: 'FIELD_REQUIRED', field: 'name' },
          { code: 'INVALID_EMAIL', field: 'email' },
          { code: 'PASSWORD_TOO_SHORT', field: 'password' },
        ]),
      );
      expect(JSON.stringify(body)).not.toMatch(/secret|sensitive-value/);
      return;
    }
    throw new Error('Expected rejection');
  });
  it('does not apply signup complexity to signin', () => {
    expect(
      new JoiValidationPipe(signinSchema).transform({
        email: valid.email,
        password: 'x',
      }).password,
    ).toBe('x');
  });
  it.each([undefined, null, [], 'body'])(
    'rejects non-object input %s',
    (value) => {
      expect(() => pipe.transform(value)).toThrow(ApiException);
    },
  );
});

describe('Schema-driven validation details', () => {
  it.each([
    ['short1!', 'PASSWORD_TOO_SHORT'],
    ['x'.repeat(129) + '1!', 'PASSWORD_TOO_LONG'],
    ['12345678!', 'PASSWORD_LETTER_REQUIRED'],
    ['abcdefgh!', 'PASSWORD_NUMBER_REQUIRED'],
    ['Password1 ', 'PASSWORD_SPECIAL_REQUIRED'],
  ])('reports the specific password rule', (password, code) => {
    try {
      pipe.transform({ ...valid, password });
    } catch (error: unknown) {
      if (!(error instanceof ApiException)) throw error;
      expect(error.getResponse()).toHaveProperty(
        'errors',
        expect.arrayContaining([{ code, field: 'password' }]),
      );
      return;
    }
    throw new Error('Expected invalid password');
  });
  it('supports unrelated schema fields without reflecting unknown keys', () => {
    const custom = new JoiValidationPipe(
      Joi.object<{ displayName: string }>({
        displayName: Joi.string().required(),
      }),
    );
    try {
      custom.transform({ attackerControlled: 'private' });
    } catch (error: unknown) {
      if (!(error instanceof ApiException)) throw error;
      expect(error.getResponse()).toEqual({
        errors: [
          { code: 'FIELD_REQUIRED', field: 'displayName' },
          { code: 'UNKNOWN_FIELD' },
        ],
      });
      return;
    }
    throw new Error('Expected validation failure');
  });
});
